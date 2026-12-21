import type { PageTextLayerExtract, WholePageRecognition } from "@oi/contracts";

import type {
  AdoptedPageView,
  PageAdopter,
} from "../application/ports/page-adopter.js";

export function createMemoryPageAdopter(): PageAdopter {
  const pages = new Map<string, AdoptedPageView>();
  return {
    readAdopted(documentId, page) {
      return { ok: true, value: pages.get(key(documentId, page)) ?? null };
    },
    listAdopted(documentId) {
      return {
        ok: true,
        value: [...pages.values()].filter(
          (row) => row.documentId === documentId,
        ),
      };
    },
    adoptRecognition(input) {
      const adopted = fromRecognition(input.documentId, input.recognition);
      pages.set(key(input.documentId, adopted.page), adopted);
      return { ok: true, value: adopted };
    },
    adoptTextLayer(input) {
      const adopted = fromTextLayer(input.documentId, input.textLayer);
      pages.set(key(input.documentId, adopted.page), adopted);
      return { ok: true, value: adopted };
    },
  };
}

function fromRecognition(
  documentId: string,
  recognition: WholePageRecognition,
): AdoptedPageView {
  return {
    documentId,
    page: recognition.page,
    revisionId: `rev-${documentId}-${String(recognition.page)}`,
    blocks: recognition.blocks.map((block) => ({
      blockId: block.blockId,
      kind: block.kind,
      text: block.text,
      latex: block.latex,
    })),
  };
}

function fromTextLayer(
  documentId: string,
  textLayer: PageTextLayerExtract,
): AdoptedPageView {
  return {
    documentId,
    page: textLayer.page,
    revisionId: `rev-${documentId}-${String(textLayer.page)}`,
    blocks: textLayer.glyphs.map((glyph, index) => ({
      blockId: `t${String(textLayer.page)}-${String(index)}`,
      kind: "paragraph" as const,
      text: glyph.text,
      latex: null,
    })),
  };
}

function key(documentId: string, page: number): string {
  return `${documentId}:${String(page)}`;
}
