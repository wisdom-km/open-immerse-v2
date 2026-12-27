import type { AdoptedPage, AdoptPageInput } from "@oi/feature-document";
import type { AppStorage } from "@oi/platform-node";

import { createAdoptedPageStore } from "./adopted-page-store.js";
import type {
  AdoptedPageView,
  IngestResult,
  PageAdopter,
  PageTextLayerExtract,
  WholePageRecognition,
} from "./ingest-local-types.js";

export function createAdoptedPageAdopter(storage: AppStorage): PageAdopter {
  const store = createAdoptedPageStore(storage);
  return {
    readAdopted(documentId, page) {
      return mapRead(store.readAdoptedPage(documentId, page));
    },
    listAdopted(documentId) {
      const listed = store.listAdoptedPages(documentId);
      if (!listed.ok) {
        return rejected();
      }
      return { ok: true, value: listed.value.map(viewOf) };
    },
    adoptRecognition(input) {
      return mapAdopted(store.adoptRecognition(toAdoptInput(input)));
    },
    adoptTextLayer(input) {
      return mapAdopted(
        store.adoptRecognition(
          toAdoptInput({
            documentId: input.documentId,
            recognition: recognitionFromTextLayer(input.textLayer),
            textLayer: input.textLayer,
          }),
        ),
      );
    },
  };
}

function mapRead(
  result:
    | { readonly ok: true; readonly value: AdoptedPage | null }
    | { readonly ok: false },
): IngestResult<AdoptedPageView | null> {
  if (!result.ok) {
    return rejected();
  }
  return {
    ok: true,
    value: result.value === null ? null : viewOf(result.value),
  };
}

function mapAdopted(
  result:
    | { readonly ok: true; readonly value: AdoptedPage }
    | { readonly ok: false },
): IngestResult<AdoptedPageView> {
  if (!result.ok) {
    return rejected();
  }
  return { ok: true, value: viewOf(result.value) };
}

function viewOf(page: AdoptedPage): AdoptedPageView {
  return {
    documentId: page.documentId,
    page: page.page,
    revisionId: page.revisionId,
    blocks: page.blocks.map((block) => ({
      blockId: block.blockId,
      kind: block.kind,
      text: block.text,
      latex: block.latex,
    })),
  };
}

function toAdoptInput(input: {
  readonly documentId: string;
  readonly recognition: WholePageRecognition;
  readonly textLayer: PageTextLayerExtract;
}): AdoptPageInput {
  return {
    documentId: input.documentId,
    recognition: {
      page: input.recognition.page,
      blocks: input.recognition.blocks.map((block) => ({
        blockId: block.blockId,
        kind: contractKind(block.kind),
        text: block.text,
        latex: block.latex,
        bbox: block.bbox === null ? null : { ...block.bbox },
      })),
    },
    textLayer: {
      page: input.textLayer.page,
      textLayer: input.textLayer.textLayer,
      glyphs: input.textLayer.glyphs.map((glyph) => ({
        text: glyph.text,
        bbox: { ...glyph.bbox },
      })),
    },
  };
}

function recognitionFromTextLayer(
  textLayer: PageTextLayerExtract,
): WholePageRecognition {
  return {
    page: textLayer.page,
    blocks: textLayer.glyphs.map((glyph, index) => ({
      blockId: `t${String(textLayer.page)}-${String(index)}`,
      kind: "paragraph" as const,
      text: glyph.text,
      latex: null,
      bbox: glyph.bbox,
    })),
  };
}

function contractKind(
  kind: WholePageRecognition["blocks"][number]["kind"],
): AdoptPageInput["recognition"]["blocks"][number]["kind"] {
  if (
    kind === "paragraph" ||
    kind === "heading" ||
    kind === "formula_inline" ||
    kind === "formula_display" ||
    kind === "figure" ||
    kind === "table" ||
    kind === "caption" ||
    kind === "other"
  ) {
    return kind;
  }
  return "other";
}

function rejected<T>(): IngestResult<T> {
  return { ok: false, error: { code: "rejected", retryable: false } };
}
