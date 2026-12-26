import {
  createRecognizeWholePage,
  type LlmMultimodalProviderDeps,
  type ParsingFailure,
} from "@oi/feature-parsing";

import type {
  IngestCancel,
  IngestPortFailure,
  IngestResult,
  PageTextLayerExtract,
  WholePageBlock,
  WholePageRecognition,
  WholePageRecognizer,
} from "./ingest-local-types.js";
import { createParseJobIds, type ParseJobIds } from "./parse-job-ids.js";
import { createPerCallLlmMultimodalProvider } from "./parsing-wiring.js";
import {
  asAbortSignal,
  createMemoryPageImages,
  type MemoryPageImages,
  type ProviderTransportResolution,
} from "./provider-transport-wiring.js";

export type RecognizerAdapterDeps = Readonly<{
  resolveTransport: (images: MemoryPageImages) => ProviderTransportResolution;
  budget: LlmMultimodalProviderDeps["budget"];
  jobIds?: ParseJobIds;
}>;

/** 把整页识别接到 parsing-wiring 与真实 ChatTransport。 */
export function createRecognizerAdapter(
  deps: RecognizerAdapterDeps,
): WholePageRecognizer {
  const images = createMemoryPageImages();
  const jobIds = deps.jobIds ?? createParseJobIds("recognize");
  return {
    recognize(input) {
      return recognizePage(deps, images, jobIds, input);
    },
  };
}

async function recognizePage(
  deps: RecognizerAdapterDeps,
  images: MemoryPageImages,
  jobIds: ParseJobIds,
  input: Parameters<WholePageRecognizer["recognize"]>[0],
): Promise<IngestResult<WholePageRecognition>> {
  if (cancelled(input.signal)) {
    return { ok: false, error: portFailure("cancelled") };
  }
  const resolved = deps.resolveTransport(images);
  if (resolved.status === "unconfigured") {
    return { ok: false, error: portFailure("rejected") };
  }
  const recognize = createRecognizeWholePage(
    createPerCallLlmMultimodalProvider(
      {
        transport: wrapTransport(resolved.transport),
        images,
        budget: deps.budget,
        vendorId: resolved.vendorId,
        capability: resolved.capability,
      },
      jobIds,
    ),
  );
  try {
    const result = await recognize({
      pageImage: input.pageImage,
      textLayer: mutableLayer(input.textLayer),
      documentId: input.documentId,
      ...(input.signal === undefined
        ? {}
        : { signal: asAbortSignal(input.signal) ?? input.signal }),
    });
    if (!result.ok) {
      return { ok: false, error: mapParsingFailure(result.error) };
    }
    return { ok: true, value: localRecognition(result.value) };
  } finally {
    images.clear();
  }
}

function wrapTransport(
  transport: Extract<
    ProviderTransportResolution,
    { status: "ready" }
  >["transport"],
) {
  return {
    send(
      request: Parameters<typeof transport.send>[0],
      reservation: Parameters<typeof transport.send>[1],
      signal?: IngestCancel,
    ) {
      return transport.send(request, reservation, asAbortSignal(signal));
    },
  };
}

function mapParsingFailure(error: ParsingFailure): IngestPortFailure {
  if (error.code === "cancelled") {
    return portFailure("cancelled");
  }
  if (error.code === "budget_exhausted") {
    return portFailure("budget_exhausted");
  }
  if (error.code === "invalid_input" || error.code === "page_mismatch") {
    return portFailure("rejected");
  }
  return {
    code: "provider_failed",
    retryable: error.retryable,
  };
}

function mutableLayer(layer: PageTextLayerExtract): {
  page: number;
  textLayer: PageTextLayerExtract["textLayer"];
  glyphs: {
    text: string;
    bbox: { x: number; y: number; width: number; height: number };
  }[];
} {
  return {
    page: layer.page,
    textLayer: layer.textLayer,
    glyphs: layer.glyphs.map((glyph) => ({
      text: glyph.text,
      bbox: { ...glyph.bbox },
    })),
  };
}

function localRecognition(value: {
  readonly page: number;
  readonly blocks: readonly {
    readonly blockId: string;
    readonly kind: string;
    readonly text: string | null;
    readonly latex: string | null;
    readonly bbox: WholePageBlock["bbox"];
  }[];
}): WholePageRecognition {
  return {
    page: value.page,
    blocks: value.blocks.map((block) => ({
      blockId: block.blockId,
      kind: localKind(block.kind),
      text: block.text,
      latex: block.latex,
      bbox: block.bbox,
    })),
  };
}

const LOCAL_KINDS: ReadonlySet<string> = new Set([
  "heading",
  "paragraph",
  "list_item",
  "caption",
  "footnote",
  "quote",
  "formula_inline",
  "formula_display",
  "table",
  "figure",
  "header",
  "footer",
  "page_number",
  "other",
]);

function localKind(kind: string): WholePageBlock["kind"] {
  return LOCAL_KINDS.has(kind) ? (kind as WholePageBlock["kind"]) : "paragraph";
}

function cancelled(signal: IngestCancel | undefined): boolean {
  return signal !== undefined && signal.aborted;
}

function portFailure(
  code: IngestPortFailure["code"],
  retryable = false,
): IngestPortFailure {
  return { code, retryable };
}
