import type { UsageReport } from "@oi/contracts";

import { isRecord, readString } from "../../json.js";
import { readAnthropicUsage } from "./usage.js";

export type AnthropicResult = Readonly<{
  text: string;
  usage: UsageReport;
}>;

export { readAnthropicUsage } from "./usage.js";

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
