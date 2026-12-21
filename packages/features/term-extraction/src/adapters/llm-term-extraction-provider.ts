import {
  createChatTransport,
  type ChatTransportDeps,
} from "../../../../providers/src/index.js";

import { termExtractionCancelled } from "../application/cancel.js";
import type {
  ChatChunk,
  ChatRequest,
  ProviderFailure,
  Reservation,
  Result,
  UsageReport,
} from "../application/ports/provider-call.js";
import type {
  TermExtractionCancel,
  TermExtractionProvider,
  TermExtractionProviderFailure,
  TermExtractionProviderRequest,
  TermExtractionProviderSuccess,
} from "../application/ports/term-extraction-provider.js";
import {
  cancelledFailure,
  mapTermFailure,
  unparseableFailure,
} from "./map-term-failure.js";

const MAX_OUTPUT_TOKENS = 2048;

export type TermChatTransport = {
  send(
    request: ChatRequest,
    reservation: Reservation,
    signal?: TermExtractionCancel,
  ): AsyncIterable<Result<ChatChunk, ProviderFailure>>;
};

export type LlmTermExtractionProviderDeps = Readonly<{
  transport?: TermChatTransport;
  chat?: ChatTransportDeps;
}>;

export function createLlmTermExtractionProvider(
  deps: LlmTermExtractionProviderDeps,
): TermExtractionProvider {
  const transport = resolveTransport(deps);
  return {
    capabilities() {
      return { streaming: false, idempotent: false };
    },
    extract(request, signal) {
      return extractWithTransport(transport, request, signal);
    },
  };
}

function resolveTransport(
  deps: LlmTermExtractionProviderDeps,
): TermChatTransport {
  if (deps.transport !== undefined) {
    return deps.transport;
  }
  if (deps.chat !== undefined) {
    return wrapChatTransport(createChatTransport(deps.chat));
  }
  throw new Error("term extraction transport missing");
}

function wrapChatTransport(
  transport: ReturnType<typeof createChatTransport>,
): TermChatTransport {
  return {
    send(request, reservation, signal) {
      return transport.send(request, reservation, asChatSignal(signal));
    },
  };
}

function asChatSignal(
  signal?: TermExtractionCancel,
): Parameters<ReturnType<typeof createChatTransport>["send"]>[2] {
  if (signal === undefined) {
    return undefined;
  }
  if ("addEventListener" in signal) {
    return signal as TermExtractionCancel &
      NonNullable<
        Parameters<ReturnType<typeof createChatTransport>["send"]>[2]
      >;
  }
  return undefined;
}

async function extractWithTransport(
  transport: TermChatTransport,
  request: TermExtractionProviderRequest,
  signal?: TermExtractionCancel,
): Promise<
  Result<TermExtractionProviderSuccess, TermExtractionProviderFailure>
> {
  if (termExtractionCancelled(signal)) {
    return { ok: false, error: cancelledFailure() };
  }
  const collected = await collectChat(
    transport,
    chatRequest(request),
    request.reservation,
    signal,
  );
  if (termExtractionCancelled(signal)) {
    return { ok: false, error: cancelledFailure() };
  }
  return collected;
}

async function collectChat(
  transport: TermChatTransport,
  request: ChatRequest,
  reservation: Reservation,
  signal?: TermExtractionCancel,
): Promise<
  Result<TermExtractionProviderSuccess, TermExtractionProviderFailure>
> {
  let text = "";
  let usage: UsageReport = { requests: 1, pages: 1, tokens: "unknown" };
  try {
    for await (const chunk of transport.send(request, reservation, signal)) {
      if (!chunk.ok) {
        return {
          ok: false,
          error: mapTermFailure(chunk.error, signal?.aborted === true),
        };
      }
      text += chunk.value.textDelta;
      if (chunk.value.usage !== undefined) {
        usage = chunk.value.usage;
      }
    }
  } catch {
    if (signal?.aborted === true) {
      return { ok: false, error: cancelledFailure() };
    }
    return {
      ok: false,
      error: { kind: "service_failed", retryable: true, retryAfterMs: null },
    };
  }
  if (text.trim().length === 0) {
    return { ok: false, error: unparseableFailure() };
  }
  return { ok: true, value: { text, usage } };
}

function chatRequest(request: TermExtractionProviderRequest): ChatRequest {
  return {
    messages: [
      {
        role: "system",
        parts: [{ type: "text", text: request.prompt.system }],
      },
      { role: "user", parts: [{ type: "text", text: request.prompt.user }] },
    ],
    maxOutputTokens: MAX_OUTPUT_TOKENS,
    stream: false,
  };
}
