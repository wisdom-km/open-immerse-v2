import type {
  MultimodalProvider,
  MultimodalRecognizeRequest,
} from "../application/ports/multimodal-provider.js";
import {
  parseCancelled,
  type ParseCancel,
} from "../application/ports/parse-cancel.js";
import type {
  AssetId,
  BudgetGate,
  ChatChunk,
  ChatRequest,
  JobId,
  ProviderFailure,
  Reservation,
  Result,
} from "../application/ports/provider-call.js";
import type { PageImage } from "../domain/page-image.js";
import type { ParsingFailure } from "../domain/parsing-failure.js";
import { parsingFailure } from "../domain/parsing-failure.js";
import { buildWholePagePrompt } from "../domain/prompts/recognize-whole-page.js";
import { wholePagePayloadValid } from "../domain/whole-page-payload.js";
import {
  abortedFailure,
  mapBudgetRefusal,
  mapProviderFailure,
} from "./map-provider-failure.js";
import { parseWholePageJson } from "./parse-whole-page-json.js";

const MAX_OUTPUT_TOKENS = 4096;

export type PageImageSink = {
  put(image: PageImage): AssetId;
};

/** 与 `@oi/providers` 的 `ChatTransport.send` 同形，由装配根注入真实 transport。 */
export type WholePageChatTransport = {
  send(
    request: ChatRequest,
    reservation: Reservation,
    signal?: ParseCancel,
  ): AsyncIterable<Result<ChatChunk, ProviderFailure>>;
};

export type LlmMultimodalProviderDeps = Readonly<{
  transport: WholePageChatTransport;
  images: PageImageSink;
  budget: BudgetGate;
  vendorId: string;
  capability: string;
  jobId: JobId;
}>;

export function createLlmMultimodalProvider(
  deps: LlmMultimodalProviderDeps,
): MultimodalProvider {
  return {
    recognize(request, signal) {
      return recognizeWithTransport(deps, request, signal);
    },
  };
}

async function recognizeWithTransport(
  deps: LlmMultimodalProviderDeps,
  request: MultimodalRecognizeRequest,
  signal?: ParseCancel,
): Promise<Result<unknown, ParsingFailure>> {
  if (parseCancelled(signal)) {
    return { ok: false, error: abortedFailure() };
  }
  const reserved = await deps.budget.reserve({
    vendorId: deps.vendorId,
    capability: deps.capability,
    jobId: deps.jobId,
    documentId: request.documentId ?? null,
    requests: 1,
    pages: 1,
    tokens: 0,
  });
  if (!reserved.ok) {
    return { ok: false, error: mapBudgetRefusal(reserved.error) };
  }
  if (parseCancelled(signal)) {
    await deps.budget.release(reserved.value.id);
    return { ok: false, error: abortedFailure() };
  }
  return sendAndParse(deps, request.pageImage, reserved.value, signal);
}

async function sendAndParse(
  deps: LlmMultimodalProviderDeps,
  pageImage: PageImage,
  reservation: Reservation,
  signal?: ParseCancel,
): Promise<Result<unknown, ParsingFailure>> {
  const text = await collectChatText(
    deps,
    chatRequest(deps.images.put(pageImage), pageImage),
    reservation,
    signal,
  );
  if (!text.ok) {
    return text;
  }
  if (parseCancelled(signal)) {
    return { ok: false, error: abortedFailure() };
  }
  const parsed = parseWholePageJson(text.value);
  if (!parsed.ok) {
    return parsed;
  }
  if (!wholePagePayloadValid(parsed.value)) {
    return { ok: false, error: parsingFailure("invalid_response") };
  }
  return parsed;
}

async function collectChatText(
  deps: LlmMultimodalProviderDeps,
  request: ChatRequest,
  reservation: Reservation,
  signal?: ParseCancel,
): Promise<Result<string, ParsingFailure>> {
  let text = "";
  try {
    for await (const chunk of deps.transport.send(
      request,
      reservation,
      signal,
    )) {
      if (!chunk.ok) {
        if (parseCancelled(signal)) {
          return { ok: false, error: abortedFailure() };
        }
        return { ok: false, error: mapProviderFailure(chunk.error) };
      }
      text += chunk.value.textDelta;
    }
  } catch {
    if (parseCancelled(signal)) {
      return { ok: false, error: abortedFailure() };
    }
    return { ok: false, error: parsingFailure("provider_failed") };
  }
  if (text.trim().length === 0) {
    return { ok: false, error: parsingFailure("invalid_response") };
  }
  return { ok: true, value: text };
}

function chatRequest(assetId: AssetId, pageImage: PageImage): ChatRequest {
  const prompt = buildWholePagePrompt(pageImage.page);
  return {
    messages: [
      { role: "system", parts: [{ type: "text", text: prompt.system }] },
      {
        role: "user",
        parts: [
          { type: "text", text: prompt.user },
          {
            type: "image",
            assetId,
            mediaType: pageImage.mimeType,
          },
        ],
      },
    ],
    maxOutputTokens: MAX_OUTPUT_TOKENS,
    stream: false,
  };
}
