import type { ChatRequest, ProviderFailure, Reservation } from "@oi/contracts";
import type { Result } from "@oi/kernel";
import {
  createChatTransport,
  type ChatTransport,
  type ChatTransportDeps,
} from "../../../../providers/src/index.js";

import type { ChatCapabilities } from "../domain/context-selection.js";
import { acceptsImagesFromVision } from "../domain/context-selection.js";
import type {
  ChatChunk,
  ChatInput,
  ChatProvider,
  ChatProviderFailure,
  QaCancel,
} from "../application/ports/chat-provider.js";

const MAX_OUTPUT_TOKENS = 2048;

export type QaChatTransport = {
  send(
    request: ChatRequest,
    reservation: Reservation,
    signal?: QaCancel,
  ): AsyncIterable<Result<ChatChunk, ProviderFailure>>;
};

export type LlmChatProviderDeps = Readonly<{
  transport?: QaChatTransport;
  chat?: ChatTransportDeps;
  vision?: boolean;
  streaming?: boolean;
  contextTokens?: number;
}>;

export function createLlmChatProvider(deps: LlmChatProviderDeps): ChatProvider {
  const transport = resolveTransport(deps);
  return {
    capabilities() {
      return capabilitiesOf(deps);
    },
    ask(input, signal) {
      return askWithTransport(transport, input, signal);
    },
  };
}

function capabilitiesOf(deps: LlmChatProviderDeps): ChatCapabilities {
  return {
    acceptsImages: acceptsImagesFromVision(deps.vision),
    streaming: deps.streaming !== false,
    contextTokens: deps.contextTokens ?? 8192,
  };
}

function resolveTransport(deps: LlmChatProviderDeps): QaChatTransport {
  if (deps.transport !== undefined) {
    return deps.transport;
  }
  if (deps.chat !== undefined) {
    return wrapChatTransport(createChatTransport(holdBudget(deps.chat)));
  }
  throw new Error("qa chat transport missing");
}

function holdBudget(chat: ChatTransportDeps): ChatTransportDeps {
  return {
    ...chat,
    budget: {
      reserve: (req) => chat.budget.reserve(req),
      settle: () => Promise.resolve(),
      release: () => Promise.resolve(),
    },
  };
}

function wrapChatTransport(transport: ChatTransport): QaChatTransport {
  return {
    send(request, reservation, signal) {
      return transport.send(request, reservation, asChatSignal(signal));
    },
  };
}

function asChatSignal(signal?: QaCancel): Parameters<ChatTransport["send"]>[2] {
  if (signal === undefined) {
    return undefined;
  }
  if ("addEventListener" in signal) {
    return signal as QaCancel &
      NonNullable<Parameters<ChatTransport["send"]>[2]>;
  }
  const controller = new AbortController();
  const timer = setInterval(() => {
    if (signal.aborted) {
      controller.abort();
      clearInterval(timer);
    }
  }, 20);
  controller.signal.addEventListener("abort", () => {
    clearInterval(timer);
  });
  return controller.signal;
}

async function* askWithTransport(
  transport: QaChatTransport,
  input: ChatInput,
  signal?: QaCancel,
): AsyncIterable<Result<ChatChunk, ChatProviderFailure>> {
  try {
    for await (const chunk of transport.send(
      chatRequest(input),
      input.reservation,
      signal,
    )) {
      if (!chunk.ok) {
        yield {
          ok: false,
          error: { kind: chunk.error.kind, retryable: chunk.error.retryable },
        };
        return;
      }
      yield {
        ok: true,
        value: {
          textDelta: chunk.value.textDelta,
          done: chunk.value.done,
          ...(chunk.value.usage === undefined
            ? {}
            : { usage: chunk.value.usage }),
        },
      };
    }
  } catch {
    yield {
      ok: false,
      error: {
        kind: signal?.aborted === true ? "cancelled" : "service_failed",
        retryable: signal?.aborted !== true,
      },
    };
  }
}

function chatRequest(input: ChatInput): ChatRequest {
  const parts = contextParts(input);
  return {
    messages: [
      {
        role: "system",
        parts: [
          {
            type: "text",
            text: "根据给定论文上下文回答。引用写成 [cite page=N block=ID]摘录[/cite]。",
          },
        ],
      },
      ...input.history.map((item) => ({
        role: item.role,
        parts: [{ type: "text" as const, text: item.markdown }],
      })),
      { role: "user", parts },
    ],
    maxOutputTokens: MAX_OUTPUT_TOKENS,
    stream: true,
  };
}

function contextParts(
  input: ChatInput,
): ChatRequest["messages"][number]["parts"] {
  const text = [
    input.context.text,
    ...input.context.captions,
    input.question,
  ].join("\n\n");
  if (input.context.kind === "text") {
    return [{ type: "text", text }];
  }
  return [
    { type: "text", text },
    ...input.context.crops.map((crop) => ({
      type: "image" as const,
      assetId: crop.assetId,
      mediaType: "image/png" as const,
    })),
  ];
}
