import type { UsageReport } from "@oi/contracts";

import { chatUsage } from "../../failure.js";
import { isRecord, readNumber, readString } from "../../json.js";

export type GeminiResult = Readonly<{
  text: string;
  usage: UsageReport;
}>;

export function readGeminiResponse(body: unknown): GeminiResult | null {
  if (!isRecord(body)) {
    return null;
  }
  const text = readGeminiText(body);
  if (text === null) {
    return null;
  }
  return { text, usage: readGeminiUsage(body["usageMetadata"]) };
}

export function readGeminiText(body: Record<string, unknown>): string | null {
  const candidates = body["candidates"];
  if (!Array.isArray(candidates) || candidates.length === 0) {
    return "";
  }
  const first: unknown = candidates[0];
  if (!isRecord(first) || !isRecord(first["content"])) {
    return null;
  }
  const parts = first["content"]["parts"];
  if (!Array.isArray(parts)) {
    return "";
  }
  const texts: string[] = [];
  for (const part of parts) {
    if (isRecord(part)) {
      const text = readString(part, "text");
      if (text !== null) {
        texts.push(text);
      }
    }
  }
  return texts.join("");
}

export function readGeminiUsage(usage: unknown): UsageReport {
  if (!isRecord(usage)) {
    return chatUsage("unknown");
  }
  const total = readNumber(usage, "totalTokenCount");
  if (total !== null) {
    return chatUsage(total);
  }
  const prompt = readNumber(usage, "promptTokenCount");
  const candidates = readNumber(usage, "candidatesTokenCount");
  if (prompt !== null && candidates !== null) {
    return chatUsage(prompt + candidates);
  }
  return chatUsage("unknown");
}
