import type {
  ChatChunk,
  ProviderFailure,
  ProviderRegistryRecord,
  Reservation,
} from "@oi/contracts";
import { parseReservationId } from "@oi/contracts";
import type { Result } from "@oi/kernel";
import { expect, it } from "vitest";

import { createLlmTranslationProvider } from "../../src/adapters/llm-translation-provider.js";
import { buildTranslatePrompt } from "../../src/pure.js";

const PROMPT = buildTranslatePrompt({
  placeholderText: "Hello.",
  blockKind: "paragraph",
  targetLang: "zh-CN",
  glossaryHits: [],
  contextBefore: "",
  contextAfter: "",
});

it("translates through a real ChatTransport and returns usage", async () => {
  const provider = createLlmTranslationProvider({
    chat: chatDeps(() =>
      jsonResponse(200, {
        choices: [{ message: { content: "你好。" } }],
        usage: { total_tokens: 11 },
      }),
    ),
  });
  const result = await provider.translate({
    prompt: PROMPT,
    reservation: reservation(),
  });
  expect(result).toEqual({
    ok: true,
    value: {
      text: "你好。",
      usage: { requests: 1, pages: "unknown", tokens: 11 },
    },
  });
});

it("maps a real timeout to retryable timeout and not cancelled", async () => {
  const provider = createLlmTranslationProvider({
    transport: timeoutTransport(),
  });
  const result = await provider.translate({
    prompt: PROMPT,
    reservation: reservation(),
  });
  expect(result).toEqual({
    ok: false,
    error: { kind: "timeout", retryable: true, retryAfterMs: null },
  });
});

it("maps caller abort to cancelled even when transport reports timeout", async () => {
  const signal = { aborted: false };
  const provider = createLlmTranslationProvider({
    transport: timeoutTransport(() => {
      signal.aborted = true;
    }),
  });
  const result = await provider.translate(
    { prompt: PROMPT, reservation: reservation() },
    signal,
  );
  expect(result).toEqual({
    ok: false,
    error: { kind: "cancelled", retryable: false, retryAfterMs: null },
  });
});

it("rejects a malformed empty model response", async () => {
  const provider = createLlmTranslationProvider({
    chat: chatDeps(() =>
      jsonResponse(200, {
        choices: [{ message: { content: "   " } }],
        usage: { total_tokens: 2 },
      }),
    ),
  });
  const result = await provider.translate({
    prompt: PROMPT,
    reservation: reservation(),
  });
  expect(result.ok).toBe(false);
  if (result.ok) {
    return;
  }
  expect(result.error.kind).toBe("unparseable_output");
});

function chatDeps(handler: () => Response) {
  return {
    record: openaiRecord(),
    authorizer: {
      authorize() {
        return Promise.resolve({
          ok: true as const,
          value: { authorization: "Bearer oitest_translation" },
        });
      },
    },
    egress: { check: () => Promise.resolve("allow" as const) },
    budget: {
      reserve() {
        return Promise.resolve({ ok: true as const, value: reservation() });
      },
      settle() {
        return Promise.resolve();
      },
      release() {
        return Promise.resolve();
      },
    },
    images: {
      read() {
        return Promise.resolve(new Uint8Array());
      },
    },
    timeoutMs: 1000,
    capability: "translation",
    fetch: () => Promise.resolve(handler()),
  };
}

function openaiRecord(): ProviderRegistryRecord {
  return {
    vendorId: "openai",
    format: "openai-chat",
    baseUrl: "https://api.openai.com/v1",
    allowedHosts: ["api.openai.com"],
    modelId: "gpt-6.3-astra",
    capabilities: {
      chat: true,
      vision: false,
      ocr: false,
      scoring: false,
      streaming: false,
    },
    credentialSlot: "apiKey",
  };
}

function timeoutTransport(onSend?: () => void) {
  return {
    async *send(): AsyncIterable<Result<ChatChunk, ProviderFailure>> {
      await Promise.resolve();
      onSend?.();
      yield {
        ok: false,
        error: {
          kind: "timeout",
          retryable: true,
          retryAfterMs: null,
          httpStatus: null,
          vendorCode: null,
          requestId: null,
        },
      };
    },
  };
}

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function reservation(): Reservation {
  const parsed = parseReservationId("res-1");
  if (!parsed.ok) {
    throw new Error("reservation");
  }
  return { id: parsed.value };
}
