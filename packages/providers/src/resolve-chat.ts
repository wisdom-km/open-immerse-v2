import type { ChatRequest, ProviderFailure } from "@oi/contracts";
import type { Result } from "@oi/kernel";

import { providerFailure } from "./failure.js";
import type {
  ResolvedChat,
  ResolvedMessage,
  ResolvedPart,
} from "./formats/resolved.js";
import { encodeBase64, type ChatImageSource } from "./images.js";

export async function resolveChatRequest(
  request: ChatRequest,
  modelId: string,
  stream: boolean,
  images: ChatImageSource,
): Promise<Result<ResolvedChat, ProviderFailure>> {
  const messages: ResolvedMessage[] = [];
  for (const message of request.messages) {
    const parts: ResolvedPart[] = [];
    for (const part of message.parts) {
      if (part.type === "text") {
        parts.push({ type: "text", text: part.text });
        continue;
      }
      const bytes = await images.read(part.assetId);
      if (bytes === null) {
        return {
          ok: false,
          error: providerFailure({ kind: "invalid_request", retryable: false }),
        };
      }
      parts.push({
        type: "image",
        mediaType: part.mediaType,
        base64: encodeBase64(bytes),
      });
    }
    messages.push({ role: message.role, parts });
  }
  return {
    ok: true,
    value: {
      modelId,
      messages,
      maxOutputTokens: request.maxOutputTokens,
      stream,
    },
  };
}

export function requestHasImage(request: ChatRequest): boolean {
  return request.messages.some((message) =>
    message.parts.some((part) => part.type === "image"),
  );
}
