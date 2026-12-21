import {
  createChatTransport,
  type ChatTransportDeps,
} from "../../../../providers/src/index.js";

import { translationCancelled } from "../application/cancel.js";
import type {
  ChatChunk,
  ChatRequest,
  ProviderFailure,
  Reservation,
  Result,
  UsageReport,
} from "../application/ports/provider-call.js";
import type {
  TranslationCancel,
  TranslationProvider,
  TranslationProviderFailure,
  TranslationProviderRequest,
  TranslationProviderSuccess,
} from "../application/ports/translation-provider.js";
import {
  cancelledFailure,
  mapTranslationFailure,
  unparseableFailure,
} from "./map-translation-failure.js";

const MAX_OUTPUT_TOKENS = 2048;

export type TranslationChatTransport = {
  send(
    request: ChatRequest,
    reservation: Reservation,
    signal?: TranslationCancel,
  ): AsyncIterable<Result<ChatChunk, ProviderFailure>>;
};

export type LlmTranslationProviderDeps = Readonly<{
  transport?: TranslationChatTransport;
  chat?: ChatTransportDeps;
  contextTokens?: number;
}>;

export function createLlmTranslationProvider(
  deps: LlmTranslationProviderDeps,
): TranslationProvider {
  const transport = resolveTransport(deps);
  return {
    capabilities() {
      return {
        streaming: false,
        idempotent: false,
        contextTokens: deps.contextTokens ?? 8192,
      };
    },
    translate(request, signal) {
      return translateWithTransport(transport, request, signal);
    },
  };
}

function resolveTransport(
  deps: LlmTranslationProviderDeps,
): TranslationChatTransport {
  if (deps.transport !== undefined) {
    return deps.transport;
  }
  if (deps.chat !== undefined) {
    return wrapChatTransport(createChatTransport(deps.chat));
  }
  throw new Error("translation transport missing");
}

function wrapChatTransport(
  transport: ReturnType<typeof createChatTransport>,
): TranslationChatTransport {
  return {
    send(request, reservation, signal) {
      return transport.send(request, reservation, asChatSignal(signal));
    },
  };
}

function asChatSignal(
  signal?: TranslationCancel,
): Parameters<ReturnType<typeof createChatTransport>["send"]>[2] {
  if (signal === undefined) {
    return undefined;
  }
  if (isChatSignal(signal)) {
    return signal;
  }
  return undefined;
}

function isChatSignal(
  signal: TranslationCancel,
): signal is TranslationCancel &
  NonNullable<Parameters<ReturnType<typeof createChatTransport>["send"]>[2]> {
  return "addEventListener" in signal;
}

async function translateWithTransport(
  transport: TranslationChatTransport,
  request: TranslationProviderRequest,
  signal?: TranslationCancel,
): Promise<Result<TranslationProviderSuccess, TranslationProviderFailure>> {
  if (translationCancelled(signal)) {
    return { ok: false, error: cancelledFailure() };
  }
  const collected = await collectChat(
    transport,
    chatRequest(request),
    request.reservation,
    signal,
  );
  if (translationCancelled(signal)) {
    return { ok: false, error: cancelledFailure() };
  }
  return collected;
}

async function collectChat(
  transport: TranslationChatTransport,
  request: ChatRequest,
  reservation: Reservation,
  signal?: TranslationCancel,
): Promise<Result<TranslationProviderSuccess, TranslationProviderFailure>> {
  let text = "";
  let usage: UsageReport = { requests: 1, pages: 0, tokens: "unknown" };
  try {
    for await (const chunk of transport.send(request, reservation, signal)) {
      if (!chunk.ok) {
        return {
          ok: false,
          error: mapTranslationFailure(chunk.error, signal?.aborted === true),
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

function chatRequest(request: TranslationProviderRequest): ChatRequest {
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
