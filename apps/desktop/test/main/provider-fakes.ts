import type { TranslationStore } from "@oi/feature-translation";

import type {
  ProviderBudget,
  ProviderChatDeps,
  ProviderChatTransport,
  ProviderFetch,
  StoredProviderBinding,
} from "../../src/main/provider-transport-wiring.js";

export const TEST_SECRET = "oitest_desktopkey";

export const VISION_CAPS = {
  chat: true,
  vision: true,
  ocr: false,
  scoring: false,
  streaming: false,
} as const;

export function openaiBinding(
  overrides: Partial<StoredProviderBinding> = {},
): StoredProviderBinding {
  return {
    vendorId: "openai",
    format: "openai-chat",
    baseUrl: "https://api.openai.com/v1",
    modelId: "gpt-6.3-astra",
    allowedHosts: ["api.openai.com"],
    credentialSlot: "ai_multimodal",
    capabilities: VISION_CAPS,
    ...overrides,
  };
}

export function allowEgress(): ProviderChatDeps["egress"] {
  return { check: () => Promise.resolve("allow") };
}

export function denyEgress(
  decision: "ask" | "refused",
): ProviderChatDeps["egress"] {
  return { check: () => Promise.resolve(decision) };
}

export type FakeBudget = ProviderBudget & {
  reserves: Parameters<ProviderBudget["reserve"]>[0][];
  settled: string[];
  released: string[];
};

export function createFakeBudget(options?: { refuse?: boolean }): FakeBudget {
  const reserves: FakeBudget["reserves"] = [];
  const settled: string[] = [];
  const released: string[] = [];
  const state = { n: 0 };
  return {
    reserves,
    settled,
    released,
    reserve(req) {
      reserves.push(req);
      if (options?.refuse === true) {
        return Promise.resolve({
          ok: false,
          error: {
            code: "budget_exhausted",
            account: { vendorId: "openai", capability: "translation" },
            limitKind: "requests",
          },
        });
      }
      state.n += 1;
      return Promise.resolve({
        ok: true,
        value: { id: `res-${String(state.n)}` as never },
      });
    },
    settle(id) {
      settled.push(String(id));
      return Promise.resolve();
    },
    release(id) {
      released.push(String(id));
      return Promise.resolve();
    },
  };
}

export function mockFetch(
  handler: (call: {
    url: string;
    headers: Record<string, string>;
    body: string;
  }) => Response | Promise<Response>,
): { fetch: ProviderFetch; calls: Array<{ url: string; body: string }> } {
  const calls: Array<{ url: string; body: string }> = [];
  const fetchImpl: ProviderFetch = async (url, init) => {
    calls.push({ url, body: init.body });
    if (init.signal.aborted) {
      const error = new Error("aborted");
      error.name = "AbortError";
      throw error;
    }
    return handler({ url, headers: init.headers, body: init.body });
  };
  return { fetch: fetchImpl, calls };
}

export function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

export function openaiChat(text: string): Response {
  return jsonResponse(200, {
    choices: [{ message: { content: text } }],
    usage: { total_tokens: 9 },
  });
}

export function hangingFetch(): ProviderFetch {
  return (_url, init) =>
    new Promise((_resolve, reject) => {
      if (init.signal.aborted) {
        const error = new Error("aborted");
        error.name = "AbortError";
        reject(error);
        return;
      }
      init.signal.addEventListener("abort", () => {
        const error = new Error("aborted");
        error.name = "AbortError";
        reject(error);
      });
    });
}

export function createFakeChatTransport(
  chat: ProviderChatDeps,
): ProviderChatTransport {
  return {
    async *send(request, reservation, signal) {
      const decision = await chat.egress.check({
        vendorId: chat.record.vendorId,
        capability: chat.capability,
        host: new URL(chat.record.baseUrl).host,
      });
      if (decision !== "allow") {
        await chat.budget.release(reservation.id);
        yield {
          ok: false,
          error: {
            kind: "auth",
            retryable: false,
            retryAfterMs: null,
            httpStatus: null,
            vendorCode: null,
            requestId: null,
          },
        };
        return;
      }
      const fetchImpl = chat.fetch;
      if (fetchImpl === undefined) {
        yield {
          ok: false,
          error: {
            kind: "service_failed",
            retryable: true,
            retryAfterMs: null,
            httpStatus: null,
            vendorCode: null,
            requestId: null,
          },
        };
        return;
      }
      try {
        const response = await fetchImpl(`${chat.record.baseUrl}/chat`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(request),
          signal: abortSignal(signal),
          redirect: "error",
        });
        if (!response.ok) {
          yield {
            ok: false,
            error: {
              kind: "service_failed",
              retryable: true,
              retryAfterMs: null,
              httpStatus: response.status,
              vendorCode: null,
              requestId: null,
            },
          };
          return;
        }
        const payload = (await response.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        await chat.budget.settle(reservation.id, {
          requests: 1,
          pages: 0,
          tokens: 9,
        });
        yield {
          ok: true,
          value: {
            textDelta: payload.choices?.[0]?.message?.content ?? "",
            done: true,
          },
        };
      } catch {
        if (signal?.aborted === true) {
          yield {
            ok: false,
            error: {
              kind: "timeout",
              retryable: false,
              retryAfterMs: null,
              httpStatus: null,
              vendorCode: null,
              requestId: null,
            },
          };
          return;
        }
        yield {
          ok: false,
          error: {
            kind: "service_failed",
            retryable: true,
            retryAfterMs: null,
            httpStatus: null,
            vendorCode: null,
            requestId: null,
          },
        };
      }
    },
  };
}

export function createMemoryStore(): TranslationStore {
  const blocks = new Map<
    string,
    NonNullable<ReturnType<TranslationStore["readBlock"]>>
  >();
  const cache = new Map<
    string,
    NonNullable<ReturnType<TranslationStore["readCache"]>>
  >();
  return {
    readBlock(documentId, revisionId, sourceBlockId, version) {
      return blocks.get(
        blockKey(documentId, revisionId, sourceBlockId, version),
      );
    },
    listBlockVersions(documentId, revisionId, sourceBlockId) {
      return [...blocks.values()].filter(
        (block) =>
          block.documentId === documentId &&
          block.revisionId === revisionId &&
          block.sourceBlockId === sourceBlockId,
      );
    },
    listRevisionBlocks(documentId, revisionId) {
      return [...blocks.values()].filter(
        (block) =>
          block.documentId === documentId && block.revisionId === revisionId,
      );
    },
    writeBlock(block) {
      blocks.set(
        blockKey(
          block.documentId,
          block.revisionId,
          block.sourceBlockId,
          block.version,
        ),
        block,
      );
    },
    readCache(cacheKey) {
      return cache.get(cacheKey);
    },
    writeCache(entry) {
      cache.set(entry.cacheKey, entry);
    },
  };
}

function abortSignal(
  signal: { readonly aborted: boolean } | undefined,
): AbortSignal {
  if (signal !== undefined && "addEventListener" in signal) {
    return signal as AbortSignal;
  }
  const controller = new AbortController();
  if (signal?.aborted === true) {
    controller.abort();
  }
  return controller.signal;
}

function blockKey(
  documentId: string,
  revisionId: string,
  sourceBlockId: string,
  version: number,
): string {
  return `${documentId}\0${revisionId}\0${sourceBlockId}\0${String(version)}`;
}
