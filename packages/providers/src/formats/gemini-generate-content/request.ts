import type { ResolvedChat, ResolvedPart } from "../resolved.js";
import { joinUrl } from "../../http/host.js";

export function geminiGenerateUrl(
  baseUrl: string,
  modelId: string,
  stream: boolean,
): string {
  const action = stream ? `:streamGenerateContent?alt=sse` : `:generateContent`;
  return joinUrl(baseUrl, `/models/${encodeURIComponent(modelId)}${action}`);
}

export function buildGeminiBody(input: ResolvedChat): unknown {
  const system = input.messages.filter((message) => message.role === "system");
  const contents = input.messages
    .filter((message) => message.role !== "system")
    .map((message) => ({
      role: message.role === "assistant" ? "model" : "user",
      parts: message.parts.map(geminiPart),
    }));
  const body: Record<string, unknown> = {
    contents,
    generationConfig: { maxOutputTokens: input.maxOutputTokens },
  };
  if (system.length > 0) {
    body["systemInstruction"] = {
      parts: system.flatMap((message) => message.parts.map(geminiPart)),
    };
  }
  return body;
}

function geminiPart(part: ResolvedPart): unknown {
  if (part.type === "text") {
    return { text: part.text };
  }
  return {
    inlineData: {
      mimeType: part.mediaType,
      data: part.base64,
    },
  };
}
