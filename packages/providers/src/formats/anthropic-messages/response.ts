import type { UsageReport } from "@oi/contracts";

import { chatUsage } from "../../failure.js";
import { isRecord, readNumber, readString } from "../../json.js";

export type AnthropicResult = Readonly<{
  text: string;
  usage: UsageReport;
}>;

export function readAnthropicResponse(body: unknown): AnthropicResult | null {
  if (!isRecord(body)) {
    return null;
  }
  const content = body["content"];
  if (!Array.isArray(content)) {
    return null;
  }
  const texts: string[] = [];
  for (const block of content) {
    if (isRecord(block) && block["type"] === "text") {
      const text = readString(block, "text");
      if (text !== null) {
        texts.push(text);
      }
    }
  }
  return { text: texts.join(""), usage: readAnthropicUsage(body["usage"]) };
}

export function readAnthropicUsage(usage: unknown): UsageReport {
  if (!isRecord(usage)) {
    return chatUsage("unknown");
  }
  const input = readNumber(usage, "input_tokens");
  const output = readNumber(usage, "output_tokens");
  if (input !== null && output !== null) {
    return chatUsage(input + output);
  }
  return chatUsage("unknown");
}
