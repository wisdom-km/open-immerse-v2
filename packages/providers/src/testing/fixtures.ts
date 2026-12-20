import type {
  BudgetGate,
  ChatRequest,
  EgressCheck,
  ProviderAuthorizer,
  ProviderRegistryRecord,
  Reservation,
  UsageReport,
} from "@oi/contracts";
import { parseAssetId, parseReservationId } from "@oi/contracts";

import type { ChatImageSource } from "../images.js";
import type { FetchLike } from "../http/client.js";

export const TEST_KEY = "oitest_providerskey";

export const PNG_1X1 = Uint8Array.from(
  atob(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  ),
  (char) => char.charCodeAt(0),
);

export function reservation(): Reservation {
  const id = parseReservationId("res_test");
  if (!id.ok) {
    throw new Error("reservation id");
  }
  return { id: id.value };
}

export function assetId(value = "asset_test") {
  const parsed = parseAssetId(value);
  if (!parsed.ok) {
    throw new Error("asset id");
  }
  return parsed.value;
}

export function textRequest(stream = false): ChatRequest {
  return {
    messages: [{ role: "user", parts: [{ type: "text", text: "hello" }] }],
    maxOutputTokens: 16,
    stream,
  };
}

export function imageRequest(): ChatRequest {
  return {
    messages: [
      {
        role: "user",
        parts: [
          { type: "text", text: "what is this" },
          { type: "image", assetId: assetId(), mediaType: "image/png" },
        ],
      },
    ],
    maxOutputTokens: 16,
    stream: false,
  };
}

export function openaiRecord(
  overrides: Partial<ProviderRegistryRecord> = {},
): ProviderRegistryRecord {
  return {
    vendorId: "openai",
    format: "openai-chat",
    baseUrl: "https://api.openai.com/v1",
    allowedHosts: ["api.openai.com"],
    modelId: "gpt-6.3-astra",
    capabilities: {
      chat: true,
      vision: true,
      ocr: false,
      scoring: false,
      streaming: true,
    },
    credentialSlot: "apiKey",
    ...overrides,
  };
}

export function anthropicRecord(): ProviderRegistryRecord {
  return {
    vendorId: "anthropic",
    format: "anthropic-messages",
    baseUrl: "https://api.anthropic.com",
    allowedHosts: ["api.anthropic.com"],
    modelId: "claude-opus-5-5",
    capabilities: {
      chat: true,
      vision: true,
      ocr: false,
      scoring: false,
      streaming: true,
    },
    credentialSlot: "apiKey",
  };
}

export function geminiRecord(): ProviderRegistryRecord {
  return {
    vendorId: "gemini",
    format: "gemini-generate-content",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta",
    allowedHosts: ["generativelanguage.googleapis.com"],
    modelId: "gemini-2.5-flash",
    capabilities: {
      chat: true,
      vision: true,
      ocr: false,
      scoring: false,
      streaming: true,
    },
    credentialSlot: "apiKey",
  };
}

export type RecordedCall = {
  url: string;
  headers: Record<string, string>;
  body: string;
  redirect: "error";
};

export function mockFetch(
  handler: (call: RecordedCall) => Promise<Response> | Response,
): { fetch: FetchLike; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl: FetchLike = async (url, init) => {
    const call = {
      url,
      headers: init.headers,
      body: init.body,
      redirect: init.redirect,
    };
    calls.push(call);
    if (init.signal.aborted) {
      throw abortError();
    }
    return handler(call);
  };
  return { fetch: fetchImpl, calls };
}

export function jsonResponse(
  status: number,
  body: unknown,
  headers: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });
}

export function sseResponse(text: string): Response {
  return new Response(text, {
    status: 200,
    headers: { "content-type": "text/event-stream" },
  });
}

export function hangingFetch(): FetchLike {
  return (_url, init) =>
    new Promise((_resolve, reject) => {
      if (init.signal.aborted) {
        reject(abortError());
        return;
      }
      init.signal.addEventListener("abort", () => {
        reject(abortError());
      });
    });
}

export function cancellableHangingSseFetch(): {
  fetch: FetchLike;
  cancelled: () => boolean;
} {
  let cancelled = false;
  const fetchImpl: FetchLike = () => {
    const encoder = new TextEncoder();
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(
          encoder.encode('data: {"choices":[{"delta":{"content":"你"}}]}\n\n'),
        );
      },
      cancel() {
        cancelled = true;
      },
    });
    return Promise.resolve(
      new Response(body, {
        status: 200,
        headers: { "content-type": "text/event-stream" },
      }),
    );
  };
  return {
    fetch: fetchImpl,
    cancelled: () => cancelled,
  };
}

export function hangingSseFetch(): FetchLike {
  return () => {
    const encoder = new TextEncoder();
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(
          encoder.encode('data: {"choices":[{"delta":{"content":"你"}}]}\n\n'),
        );
      },
    });
    return Promise.resolve(
      new Response(body, {
        status: 200,
        headers: { "content-type": "text/event-stream" },
      }),
    );
  };
}

export function memoryBudget(): BudgetGate & {
  released: string[];
  settled: string[];
  settledUsage: UsageReport[];
} {
  const released: string[] = [];
  const settled: string[] = [];
  const settledUsage: UsageReport[] = [];
  return {
    released,
    settled,
    settledUsage,
    reserve() {
      return Promise.resolve({ ok: true, value: reservation() });
    },
    settle(id, usage) {
      settled.push(id);
      settledUsage.push(usage);
      return Promise.resolve();
    },
    release(id) {
      released.push(id);
      return Promise.resolve();
    },
  };
}

export function allowEgress(): EgressCheck {
  return { check: () => Promise.resolve("allow") };
}

export function denyEgress(decision: "ask" | "refused"): EgressCheck {
  return { check: () => Promise.resolve(decision) };
}

export function headerAuthorizer(
  headers: Readonly<Record<string, string>>,
): ProviderAuthorizer {
  return {
    authorize() {
      return Promise.resolve({ ok: true, value: headers });
    },
  };
}

export function rejectingAuthorizer(
  error: "host_not_allowed" | "secret_missing",
): ProviderAuthorizer {
  return {
    authorize() {
      return Promise.resolve({ ok: false, error });
    },
  };
}

export function memoryImages(): ChatImageSource {
  return {
    read() {
      return Promise.resolve(PNG_1X1);
    },
  };
}

function abortError(): Error {
  const error = new Error("aborted");
  error.name = "AbortError";
  return error;
}
