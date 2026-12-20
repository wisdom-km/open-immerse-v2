import type {
  ChatApiFormat,
  ProviderFailure,
  UsageReport,
} from "@oi/contracts";

import { parseJson } from "../json.js";
import { mapAnthropicError } from "./anthropic-messages/errors.js";
import {
  anthropicMessagesUrl,
  buildAnthropicMessagesBody,
} from "./anthropic-messages/request.js";
import { readAnthropicResponse } from "./anthropic-messages/response.js";
import { readAnthropicSseBlock } from "./anthropic-messages/stream.js";
import type { AnthropicUsageParts } from "./anthropic-messages/usage.js";
import { mapGeminiError } from "./gemini-generate-content/errors.js";
import {
  buildGeminiBody,
  geminiGenerateUrl,
} from "./gemini-generate-content/request.js";
import { readGeminiResponse } from "./gemini-generate-content/response.js";
import { readGeminiSseLine } from "./gemini-generate-content/stream.js";
import { mapOpenAiChatError } from "./openai-chat/errors.js";
import { buildOpenAiChatBody, openaiChatUrl } from "./openai-chat/request.js";
import { readOpenAiChatResponse } from "./openai-chat/response.js";
import { readOpenAiSseLine } from "./openai-chat/stream.js";
import type { ResolvedChat } from "./resolved.js";

export type FormatCall = Readonly<{
  url: string;
  body: unknown;
}>;

export type ParsedChat = Readonly<{
  text: string;
  usage: UsageReport;
}>;

export type StreamPiece =
  | Readonly<{
      type: "delta";
      text: string;
      usage?: UsageReport;
      anthropicUsage?: AnthropicUsageParts;
    }>
  | Readonly<{
      type: "usage";
      usage: UsageReport;
      anthropicUsage?: AnthropicUsageParts;
    }>
  | Readonly<{ type: "done" }>
  | Readonly<{ type: "ignore" }>;

export function buildFormatCall(
  format: ChatApiFormat,
  baseUrl: string,
  resolved: ResolvedChat,
): FormatCall {
  if (format === "anthropic-messages") {
    return {
      url: anthropicMessagesUrl(baseUrl),
      body: buildAnthropicMessagesBody(resolved),
    };
  }
  if (format === "gemini-generate-content") {
    return {
      url: geminiGenerateUrl(baseUrl, resolved.modelId, resolved.stream),
      body: buildGeminiBody(resolved),
    };
  }
  return { url: openaiChatUrl(baseUrl), body: buildOpenAiChatBody(resolved) };
}

export function parseFormatResponse(
  format: ChatApiFormat,
  text: string,
): ParsedChat | null {
  const body = parseJson(text);
  if (format === "anthropic-messages") {
    return readAnthropicResponse(body);
  }
  if (format === "gemini-generate-content") {
    return readGeminiResponse(body);
  }
  return readOpenAiChatResponse(body);
}

export function mapFormatError(
  format: ChatApiFormat,
  status: number,
  headers: { get(name: string): string | null },
  bodyText: string,
  nowMs: number,
  secrets: readonly string[] = [],
): ProviderFailure {
  if (format === "anthropic-messages") {
    return mapAnthropicError(status, headers, bodyText, nowMs, secrets);
  }
  if (format === "gemini-generate-content") {
    return mapGeminiError(status, headers, bodyText, nowMs, secrets);
  }
  return mapOpenAiChatError(status, headers, bodyText, nowMs, secrets);
}

export function readFormatStreamLine(
  format: ChatApiFormat,
  line: string,
  eventName: string,
): StreamPiece {
  if (format === "anthropic-messages") {
    return readAnthropicSseBlock(eventName, sseData(line));
  }
  if (format === "gemini-generate-content") {
    return readGeminiSseLine(line);
  }
  return readOpenAiSseLine(line);
}

function sseData(line: string): string {
  const trimmed = line.trim();
  if (trimmed.startsWith("data:")) {
    return trimmed.slice(5).trim();
  }
  return trimmed;
}

export function sseEventName(line: string, current: string): string {
  const trimmed = line.trim();
  if (trimmed.startsWith("event:")) {
    return trimmed.slice(6).trim();
  }
  return current;
}
