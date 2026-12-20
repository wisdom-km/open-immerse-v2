import type { UsageReport } from "@oi/contracts";

import { isRecord, parseJson, readString } from "../../json.js";
import {
  anthropicUsageReport,
  readAnthropicUsageParts,
  type AnthropicUsageParts,
} from "./usage.js";

export type AnthropicStreamEvent =
  | Readonly<{ type: "delta"; text: string }>
  | Readonly<{
      type: "usage";
      usage: UsageReport;
      anthropicUsage: AnthropicUsageParts;
    }>
  | Readonly<{ type: "done" }>
  | Readonly<{ type: "ignore" }>;

export function readAnthropicSseBlock(
  eventName: string,
  data: string,
): AnthropicStreamEvent {
  const parsed = parseJson(data);
  if (eventName === "message_stop") {
    return { type: "done" };
  }
  if (!isRecord(parsed)) {
    return { type: "ignore" };
  }
  if (eventName === "content_block_delta" && isRecord(parsed["delta"])) {
    const text = readString(parsed["delta"], "text");
    if (text !== null && text !== "") {
      return { type: "delta", text };
    }
  }
  if (eventName === "message_delta" && parsed["usage"] !== undefined) {
    return usageEvent(parsed["usage"]);
  }
  if (eventName === "message_start" && isRecord(parsed["message"])) {
    const usage = parsed["message"]["usage"];
    if (usage !== undefined) {
      return usageEvent(usage);
    }
  }
  return { type: "ignore" };
}

function usageEvent(usage: unknown): AnthropicStreamEvent {
  const anthropicUsage = readAnthropicUsageParts(usage);
  return {
    type: "usage",
    usage: anthropicUsageReport(anthropicUsage),
    anthropicUsage,
  };
}
