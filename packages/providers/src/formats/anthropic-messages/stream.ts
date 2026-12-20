import type { UsageReport } from "@oi/contracts";

import { isRecord, parseJson, readString } from "../../json.js";
import { readAnthropicUsage } from "./response.js";

export type AnthropicStreamEvent =
  | Readonly<{ type: "delta"; text: string }>
  | Readonly<{ type: "usage"; usage: UsageReport }>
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
    return { type: "usage", usage: readAnthropicUsage(parsed["usage"]) };
  }
  if (eventName === "message_start" && isRecord(parsed["message"])) {
    const usage = parsed["message"]["usage"];
    if (usage !== undefined) {
      return { type: "usage", usage: readAnthropicUsage(usage) };
    }
  }
  return { type: "ignore" };
}
