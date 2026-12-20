import type { ResolvedChat, ResolvedPart } from "../resolved.js";
import { joinUrl } from "../../http/host.js";

export function openaiChatUrl(baseUrl: string): string {
  return joinUrl(baseUrl, "/chat/completions");
}

export function buildOpenAiChatBody(input: ResolvedChat): unknown {
  const body: Record<string, unknown> = {
    model: input.modelId,
    messages: input.messages.map((message) => ({
      role: message.role,
      content: contentOf(message.parts),
    })),
    max_tokens: input.maxOutputTokens,
    stream: input.stream,
  };
  if (input.stream) {
    body["stream_options"] = { include_usage: true };
  }
  return body;
}

function contentOf(parts: readonly ResolvedPart[]): unknown {
  if (parts.length === 1 && parts[0]?.type === "text") {
    return parts[0].text;
  }
  return parts.map((part) => {
    if (part.type === "text") {
      return { type: "text", text: part.text };
    }
    return {
      type: "image_url",
      image_url: { url: `data:${part.mediaType};base64,${part.base64}` },
    };
  });
}
