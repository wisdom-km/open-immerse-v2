import type { UsageReport } from "@oi/contracts";

import { chatUsage } from "./failure.js";
import type { AnthropicUsageParts } from "./formats/anthropic-messages/usage.js";
import {
  EMPTY_ANTHROPIC_USAGE,
  anthropicUsageReport,
  mergeAnthropicUsageParts,
} from "./formats/anthropic-messages/usage.js";
import type { StreamPiece } from "./formats/dispatch.js";

export type StreamUsageState = Readonly<{
  report: UsageReport;
  anthropic: AnthropicUsageParts;
}>;

export function emptyStreamUsage(): StreamUsageState {
  return { report: chatUsage("unknown"), anthropic: EMPTY_ANTHROPIC_USAGE };
}

export function applyStreamUsage(
  state: StreamUsageState,
  piece: StreamPiece,
): StreamUsageState {
  if (piece.type !== "usage" && piece.type !== "delta") {
    return state;
  }
  if (piece.anthropicUsage !== undefined) {
    const anthropic = mergeAnthropicUsageParts(
      state.anthropic,
      piece.anthropicUsage,
    );
    return { report: anthropicUsageReport(anthropic), anthropic };
  }
  if (piece.usage !== undefined) {
    return { report: piece.usage, anthropic: state.anthropic };
  }
  return state;
}
