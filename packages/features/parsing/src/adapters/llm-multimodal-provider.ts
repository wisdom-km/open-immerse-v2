import type {
  AssetId,
  BudgetGate,
  ChatRequest,
  JobId,
  Reservation,
} from "@oi/contracts";
import type { ChatTransport } from "@oi/providers";
import type { Result } from "@oi/kernel";

import type { MultimodalProvider } from "../application/ports/multimodal-provider.js";
import {
  parseCancelled,
  type ParseCancel,
} from "../application/ports/parse-cancel.js";
import type { PageImage } from "../domain/page-image.js";
import type { ParsingFailure } from "../domain/parsing-failure.js";
import { parsingFailure } from "../domain/parsing-failure.js";
import { buildWholePagePrompt } from "../domain/prompts/recognize-whole-page.js";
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

export type LlmMultimodalProviderDeps = Readonly<{
  transport: ChatTransport;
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
      return recognizeWithTransport(deps, request.pageImage, signal);
    },
  };
}

async function recognizeWithTransport(
  deps: LlmMultimodalProviderDeps,
  pageImage: PageImage,
  signal?: ParseCancel,
): Promise<Result<unknown, ParsingFailure>> {
  if (parseCancelled(signal)) {
    return { ok: false, error: abortedFailure() };
  }
  const reserved = await deps.budget.reserve({
    vendorId: deps.vendorId,
    capability: deps.capability,
    jobId: deps.jobId,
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
  return sendAndParse(deps, pageImage, reserved.value, signal);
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
  return parseWholePageJson(text.value);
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
      abortSignalOf(signal),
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

function abortSignalOf(
  signal: ParseCancel | undefined,
): AbortSignal | undefined {
  if (signal === undefined) {
    return undefined;
  }
  return signal as AbortSignal;
}
