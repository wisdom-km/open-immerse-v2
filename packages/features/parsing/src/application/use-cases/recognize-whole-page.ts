import type { PageTextLayerExtract, WholePageRecognition } from "@oi/contracts";
import type { Result } from "@oi/kernel";

import { pageImageValid, type PageImage } from "../../domain/page-image.js";
import {
  parsingFailure,
  type ParsingFailure,
} from "../../domain/parsing-failure.js";
import { wholePagePayloadValid } from "../../domain/whole-page-payload.js";
import { normalizeWholePageRecognition } from "../../domain/whole-page-recognition.js";
import type {
  MultimodalProvider,
  MultimodalRecognizeRequest,
} from "../ports/multimodal-provider.js";
import { parseCancelled, type ParseCancel } from "../ports/parse-cancel.js";

export type RecognizeWholePageInput = Readonly<{
  pageImage: PageImage;
  textLayer: PageTextLayerExtract;
  documentId?: string | null;
  signal?: ParseCancel;
}>;

export type RecognizeWholePage = (
  input: RecognizeWholePageInput,
) => Promise<Result<WholePageRecognition, ParsingFailure>>;

export function createRecognizeWholePage(
  provider: MultimodalProvider,
): RecognizeWholePage {
  return (input) => recognizeWholePage(provider, input);
}

async function recognizeWholePage(
  provider: MultimodalProvider,
  input: RecognizeWholePageInput,
): Promise<Result<WholePageRecognition, ParsingFailure>> {
  if (parseCancelled(input.signal)) {
    return { ok: false, error: parsingFailure("cancelled") };
  }
  if (!pageImageValid(input.pageImage) || !textLayerValid(input.textLayer)) {
    return { ok: false, error: parsingFailure("invalid_input") };
  }
  if (input.pageImage.page !== input.textLayer.page) {
    return { ok: false, error: parsingFailure("page_mismatch") };
  }
  const recognized = await provider.recognize(
    recognizeRequest(input),
    input.signal,
  );
  if (!recognized.ok) {
    return recognized;
  }
  if (parseCancelled(input.signal)) {
    return { ok: false, error: parsingFailure("cancelled") };
  }
  if (!wholePagePayloadValid(recognized.value)) {
    return { ok: false, error: parsingFailure("invalid_response") };
  }
  return {
    ok: true,
    value: normalizeWholePageRecognition(
      recognized.value,
      input.pageImage.page,
      input.textLayer,
    ),
  };
}

function recognizeRequest(
  input: RecognizeWholePageInput,
): MultimodalRecognizeRequest {
  if (input.documentId === undefined) {
    return { pageImage: input.pageImage };
  }
  return {
    pageImage: input.pageImage,
    documentId: input.documentId,
  };
}

function textLayerValid(extract: PageTextLayerExtract): boolean {
  return Number.isInteger(extract.page) && extract.page >= 1;
}
