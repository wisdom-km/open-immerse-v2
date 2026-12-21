import type {
  BudgetGate,
  BudgetRefusal,
  EgressCheck,
  Reservation,
  ReserveRequest,
  StoredTranslationBlock,
  UsageReport,
} from "../../../../packages/contracts/src/index.js";
import type { TranslationStore } from "@oi/feature-translation";

import type {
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

export function allowEgress(): EgressCheck {
  return { check: () => Promise.resolve("allow") };
}

export function denyEgress(decision: "ask" | "refused"): EgressCheck {
  return { check: () => Promise.resolve(decision) };
}

export type FakeBudget = BudgetGate & {
  reserves: ReserveRequest[];
  settled: string[];
  released: string[];
};

export function createFakeBudget(options?: { refuse?: boolean }): FakeBudget {
  const reserves: ReserveRequest[] = [];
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
        return Promise.resolve({ ok: false, error: exhausted() });
      }
      state.n += 1;
      return Promise.resolve({
        ok: true,
        value: { id: `res-${String(state.n)}` as Reservation["id"] },
      });
    },
    settle(id) {
      settled.push(id);
      return Promise.resolve();
    },
    release(id) {
      released.push(id);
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

export function createMemoryStore(): TranslationStore {
  const blocks = new Map<string, StoredTranslationBlock>();
  const cache = new Map<
    string,
    {
      cacheKey: string;
      markdown: string;
      crops: StoredTranslationBlock["crops"];
      check: StoredTranslationBlock["check"];
      model: StoredTranslationBlock["model"];
      createdAt: string;
    }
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

function exhausted(): BudgetRefusal {
  return {
    code: "budget_exhausted",
    account: { vendorId: "openai", capability: "translation" },
    limitKind: "requests",
  };
}

function blockKey(
  documentId: string,
  revisionId: string,
  sourceBlockId: string,
  version: number,
): string {
  return `${documentId}\0${revisionId}\0${sourceBlockId}\0${String(version)}`;
}

export type { UsageReport };
