import type {
  ChatChunk,
  ProviderFailure,
  ProviderRegistryRecord,
  Reservation,
} from "@oi/contracts";
import { parseReservationId } from "@oi/contracts";
import type { Result } from "@oi/kernel";
import { expect, it } from "vitest";

import { createLlmTermExtractionProvider } from "../../src/adapters/llm-term-extraction-provider.js";
import { buildExtractionPrompt } from "../../src/pure.js";

const PROMPT = buildExtractionPrompt({
  page: 1,
  text: "Attention is all you need.",
});

it("extracts through a real ChatTransport and returns usage", async () => {
  const provider = createLlmTermExtractionProvider({
    chat: chatDeps(() =>
      jsonResponse(200, {
        choices: [{ message: { content: '{"terms":[]}' } }],
        usage: { total_tokens: 11 },
      }),
    ),
  });
  const result = await provider.extract({
    prompt: PROMPT,
    reservation: reservation(),
  });
  expect(result).toEqual({
    ok: true,
    value: {
      text: '{"terms":[]}',
      usage: { requests: 1, pages: "unknown", tokens: 11 },
    },
  });
});

it("maps a real timeout to retryable timeout and not cancelled", async () => {
  const provider = createLlmTermExtractionProvider({
    transport: timeoutTransport(),
  });
  const result = await provider.extract({
    prompt: PROMPT,
    reservation: reservation(),
  });
  expect(result).toEqual({
    ok: false,
    error: { kind: "timeout", retryable: true, retryAfterMs: null },
  });
});

function chatDeps(handler: () => Response) {
  return {
    record: openaiRecord(),
    authorizer: {
      authorize() {
        return Promise.resolve({
          ok: true as const,
          value: { authorization: "Bearer oitest_terms" },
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
    capability: "term-extraction",
    fetch: () => Promise.resolve(handler()),
  };
}

function openaiRecord(): ProviderRegistryRecord {
  return {
    vendorId: "openai",
    format: "openai-chat",
    baseUrl: "https://api.openai.com/v1",
    allowedHosts: ["api.openai.com"],
    modelId: "gpt-4.1",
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

function timeoutTransport() {
  return {
    async *send(): AsyncIterable<Result<ChatChunk, ProviderFailure>> {
      await Promise.resolve();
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
