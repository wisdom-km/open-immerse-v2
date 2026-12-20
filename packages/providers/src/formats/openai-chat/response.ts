import type { UsageReport } from "@oi/contracts";

import { chatUsage } from "../../failure.js";
import { isRecord, readNumber, readString } from "../../json.js";

export type OpenAiChatResult = Readonly<{
  text: string;
  usage: UsageReport;
}>;

export function readOpenAiChatResponse(body: unknown): OpenAiChatResult | null {
  if (!isRecord(body)) {
    return null;
  }
  const choices = body["choices"];
  if (!Array.isArray(choices) || choices.length === 0) {
    return null;
  }
  const first: unknown = choices[0];
  if (!isRecord(first) || !isRecord(first["message"])) {
    return null;
  }
  const text = readString(first["message"], "content") ?? "";
  return { text, usage: readOpenAiUsage(body["usage"]) };
}

export function readOpenAiUsage(usage: unknown): UsageReport {
  if (!isRecord(usage)) {
    return chatUsage("unknown");
  }
  const total = readNumber(usage, "total_tokens");
  if (total !== null) {
    return chatUsage(total);
  }
  const prompt = readNumber(usage, "prompt_tokens");
  const completion = readNumber(usage, "completion_tokens");
  if (prompt !== null && completion !== null) {
    return chatUsage(prompt + completion);
  }
  return chatUsage("unknown");
}
