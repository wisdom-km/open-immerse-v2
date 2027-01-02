import type { UsageReport } from "@oi/contracts";
import type { Result } from "@oi/kernel";

import type { ChatCapabilities } from "../domain/context-selection.js";
import type {
  ChatChunk,
  ChatInput,
  ChatProvider,
  ChatProviderFailure,
  QaCancel,
} from "../application/ports/chat-provider.js";

export type FakeChatScript = Readonly<{
  chunks: readonly string[];
  fail?: ChatProviderFailure;
  hangUntilAbort?: boolean;
  usage?: UsageReport;
}>;

export function createFakeChatProvider(
  script: FakeChatScript,
  capabilities: ChatCapabilities = {
    acceptsImages: false,
    streaming: true,
    contextTokens: 8192,
  },
): ChatProvider & { calls: ChatInput[] } {
  const calls: ChatInput[] = [];
  return {
    calls,
    capabilities() {
      return capabilities;
    },
    async *ask(input, signal) {
      calls.push(input);
      if (script.hangUntilAbort === true) {
        await waitAbort(signal);
        yield failCancelled();
        return;
      }
      for (const text of script.chunks) {
        if (signal?.aborted === true) {
          yield failCancelled();
          return;
        }
        yield okChunk(text, false);
      }
      if (script.fail !== undefined) {
        yield { ok: false, error: script.fail };
        return;
      }
      yield okChunk("", true, script.usage);
    },
  };
}

function okChunk(
  textDelta: string,
  done: boolean,
  usage?: UsageReport,
): Result<ChatChunk, ChatProviderFailure> {
  return {
    ok: true,
    value: {
      textDelta,
      done,
      ...(usage === undefined ? {} : { usage }),
    },
  };
}

function failCancelled(): Result<ChatChunk, ChatProviderFailure> {
  return { ok: false, error: { kind: "cancelled", retryable: false } };
}

function waitAbort(signal?: QaCancel): Promise<void> {
  return new Promise((resolve) => {
    const timer = setInterval(() => {
      if (signal?.aborted === true) {
        clearInterval(timer);
        resolve();
      }
    }, 5);
  });
}
