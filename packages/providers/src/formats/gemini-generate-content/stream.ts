import type { UsageReport } from "@oi/contracts";

import { isRecord, parseJson } from "../../json.js";
import { readGeminiText, readGeminiUsage } from "./response.js";

export type GeminiStreamEvent =
  | Readonly<{ type: "delta"; text: string; usage?: UsageReport }>
  | Readonly<{ type: "usage"; usage: UsageReport }>
  | Readonly<{ type: "ignore" }>;

export function readGeminiSseLine(line: string): GeminiStreamEvent {
  const trimmed = line.trim();
  if (trimmed === "" || trimmed.startsWith(":")) {
    return { type: "ignore" };
  }
  const payload = trimmed.startsWith("data:")
    ? trimmed.slice(5).trim()
    : trimmed;
  if (payload === "") {
    return { type: "ignore" };
  }
  const parsed = parseJson(payload);
  if (!isRecord(parsed)) {
    return { type: "ignore" };
  }
  const usage =
    parsed["usageMetadata"] === undefined
      ? undefined
      : readGeminiUsage(parsed["usageMetadata"]);
  const text = readGeminiText(parsed);
  if (text !== null && text !== "") {
    return usage === undefined
      ? { type: "delta", text }
      : { type: "delta", text, usage };
  }
  if (usage !== undefined) {
    return { type: "usage", usage };
  }
  return { type: "ignore" };
}
