import type { UsageReport } from "@oi/contracts";

import { isRecord, parseJson, readString } from "../../json.js";
import { readOpenAiUsage } from "./response.js";

export type OpenAiStreamEvent =
  | Readonly<{ type: "delta"; text: string }>
  | Readonly<{ type: "usage"; usage: UsageReport }>
  | Readonly<{ type: "done" }>
  | Readonly<{ type: "ignore" }>;

export function readOpenAiSseLine(line: string): OpenAiStreamEvent {
  const trimmed = line.trim();
  if (trimmed === "" || trimmed.startsWith(":")) {
    return { type: "ignore" };
  }
  if (!trimmed.startsWith("data:")) {
    return { type: "ignore" };
  }
  const data = trimmed.slice(5).trim();
  if (data === "[DONE]") {
    return { type: "done" };
  }
  const parsed = parseJson(data);
  if (!isRecord(parsed)) {
    return { type: "ignore" };
  }
  if (parsed["usage"] !== undefined && parsed["usage"] !== null) {
    return { type: "usage", usage: readOpenAiUsage(parsed["usage"]) };
  }
  const choices = parsed["choices"];
  if (!Array.isArray(choices) || choices.length === 0) {
    return { type: "ignore" };
  }
  const first: unknown = choices[0];
  if (!isRecord(first) || !isRecord(first["delta"])) {
    return { type: "ignore" };
  }
  const text = readString(first["delta"], "content");
  if (text === null || text === "") {
    return { type: "ignore" };
  }
  return { type: "delta", text };
}
