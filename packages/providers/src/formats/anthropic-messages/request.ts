import type {
  ResolvedChat,
  ResolvedMessage,
  ResolvedPart,
} from "../resolved.js";
import { joinUrl } from "../../http/host.js";

export function anthropicMessagesUrl(baseUrl: string): string {
  return joinUrl(baseUrl, "/v1/messages");
}

export function buildAnthropicMessagesBody(input: ResolvedChat): unknown {
  const system = input.messages
    .filter((message) => message.role === "system")
    .flatMap((message) => textParts(message));
  const messages = input.messages
    .filter((message) => message.role !== "system")
    .map((message) => ({
      role: message.role,
      content: message.parts.map(anthropicPart),
    }));
  const body: Record<string, unknown> = {
    model: input.modelId,
    max_tokens: input.maxOutputTokens,
    messages,
    stream: input.stream,
  };
  if (system.length > 0) {
    body["system"] = system.join("\n");
  }
  return body;
}

function textParts(message: ResolvedMessage): string[] {
  return message.parts
    .filter((part) => part.type === "text")
    .map((part) => part.text);
}

function anthropicPart(part: ResolvedPart): unknown {
  if (part.type === "text") {
    return { type: "text", text: part.text };
  }
  return {
    type: "image",
    source: {
      type: "base64",
      media_type: part.mediaType,
      data: part.base64,
    },
  };
}
