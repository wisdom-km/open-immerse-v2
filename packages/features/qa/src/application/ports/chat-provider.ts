import type { QaContext, Reservation, UsageReport } from "@oi/contracts";
import type { Result } from "@oi/kernel";

import type { ChatCapabilities } from "../../domain/context-selection.js";

/** core 的 lib 没有 DOM，不能写 AbortSignal（G14）。真实 AbortSignal 结构上满足本类型。 */
export type QaCancel = Readonly<{
  aborted: boolean;
}>;

export type ChatChunk = Readonly<{
  textDelta: string;
  done: boolean;
  usage?: UsageReport;
}>;

export type ChatProviderFailure = Readonly<{
  kind: string;
  retryable: boolean;
}>;

export type ChatInput = Readonly<{
  question: string;
  context: QaContext;
  history: readonly Readonly<{
    role: "user" | "assistant";
    markdown: string;
  }>[];
  reservation: Reservation;
}>;

export interface ChatProvider {
  capabilities(): ChatCapabilities;
  ask(
    input: ChatInput,
    signal?: QaCancel,
  ): AsyncIterable<Result<ChatChunk, ChatProviderFailure>>;
}
