import type { UsageReport } from "@oi/contracts";

import { chatUsage } from "../../failure.js";
import { isRecord, readNumber } from "../../json.js";

export type AnthropicUsageParts = Readonly<{
  inputTokens: number | null;
  outputTokens: number | null;
}>;

export const EMPTY_ANTHROPIC_USAGE: AnthropicUsageParts = {
  inputTokens: null,
  outputTokens: null,
};

export function readAnthropicUsageParts(usage: unknown): AnthropicUsageParts {
  if (!isRecord(usage)) {
    return EMPTY_ANTHROPIC_USAGE;
  }
  return {
    inputTokens: readNumber(usage, "input_tokens"),
    outputTokens: readNumber(usage, "output_tokens"),
  };
}

export function mergeAnthropicUsageParts(
  current: AnthropicUsageParts,
  next: AnthropicUsageParts,
): AnthropicUsageParts {
  return {
    inputTokens: next.inputTokens ?? current.inputTokens,
    outputTokens: next.outputTokens ?? current.outputTokens,
  };
}

export function anthropicUsageReport(parts: AnthropicUsageParts): UsageReport {
  if (parts.inputTokens !== null && parts.outputTokens !== null) {
    return chatUsage(parts.inputTokens + parts.outputTokens);
  }
  return chatUsage("unknown");
}

export function readAnthropicUsage(usage: unknown): UsageReport {
  return anthropicUsageReport(readAnthropicUsageParts(usage));
}
