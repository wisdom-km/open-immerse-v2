import type {
  AlignedWholePageBlock,
  BboxAlignKind,
  BboxAlignResult,
  PageTextLayerExtract,
  TextLayerGlyph,
  WholePageBlock,
  WholePageRecognition,
} from "@oi/contracts";

import { BBOX_PAD, overlapsPadded, unionBBox } from "./bbox-geometry.js";
import { blockNeedle, matchGlyphs } from "./glyph-match.js";

export type AlignFallback = "none" | "page_level" | "unaligned";

export type DetailedAlignedBlock = AlignedWholePageBlock & {
  readonly confidence: number;
  readonly fallback: AlignFallback;
};

export type DetailedBboxAlignResult = {
  readonly page: number;
  readonly blocks: readonly DetailedAlignedBlock[];
};

export function bboxAlign(
  recognition: WholePageRecognition,
  extract: PageTextLayerExtract,
): BboxAlignResult {
  const detailed = bboxAlignDetailed(recognition, extract);
  return {
    page: detailed.page,
    blocks: detailed.blocks.map(toContractBlock),
  };
}

export function bboxAlignDetailed(
  recognition: WholePageRecognition,
  extract: PageTextLayerExtract,
): DetailedBboxAlignResult {
  const usable = textLayerUsable(recognition, extract);
  const used = new Set<number>();
  const blocks = recognition.blocks.map((block) =>
    alignOne(block, extract.glyphs, usable, used),
  );
  return { page: recognition.page, blocks };
}

function textLayerUsable(
  recognition: WholePageRecognition,
  extract: PageTextLayerExtract,
): boolean {
  if (extract.page !== recognition.page) {
    return false;
  }
  if (extract.textLayer !== "trusted") {
    return false;
  }
  return extract.glyphs.length > 0;
}

function alignOne(
  block: WholePageBlock,
  glyphs: readonly TextLayerGlyph[],
  usable: boolean,
  used: Set<number>,
): DetailedAlignedBlock {
  if (block.bbox === null) {
    return fallbackBlock(block, "unaligned", 0);
  }
  if (!usable) {
    return fallbackBlock(block, "page_level", 0);
  }
  const candidates = unusedOverlaps(block, glyphs, used);
  const matched = matchGlyphs(blockNeedle(block), candidates.glyphs);
  if (matched === null) {
    return fallbackBlock(block, "page_level", 0);
  }
  markUsed(candidates.indexes, matched.glyphs, glyphs, used);
  const alignedBBox = unionBBox(matched.glyphs.map((glyph) => glyph.bbox));
  if (alignedBBox === null) {
    return fallbackBlock(block, "page_level", matched.confidence);
  }
  return {
    ...copyBlock(block),
    alignedBBox,
    alignment: "aligned",
    confidence: matched.confidence,
    fallback: "none",
  };
}

function unusedOverlaps(
  block: WholePageBlock,
  glyphs: readonly TextLayerGlyph[],
  used: Set<number>,
): { glyphs: TextLayerGlyph[]; indexes: number[] } {
  const picked: TextLayerGlyph[] = [];
  const indexes: number[] = [];
  if (block.bbox === null) {
    return { glyphs: picked, indexes };
  }
  for (let index = 0; index < glyphs.length; index += 1) {
    const glyph = glyphs[index];
    if (glyph === undefined || used.has(index)) {
      continue;
    }
    if (overlapsPadded(block.bbox, glyph.bbox, BBOX_PAD)) {
      picked.push(glyph);
      indexes.push(index);
    }
  }
  return { glyphs: picked, indexes };
}

function markUsed(
  candidateIndexes: readonly number[],
  matched: readonly TextLayerGlyph[],
  glyphs: readonly TextLayerGlyph[],
  used: Set<number>,
): void {
  for (const glyph of matched) {
    const index = glyphs.indexOf(glyph);
    if (index >= 0) {
      used.add(index);
      continue;
    }
    const fallback = candidateIndexes.find(
      (candidate) => glyphs[candidate] === glyph,
    );
    if (fallback !== undefined) {
      used.add(fallback);
    }
  }
}

function fallbackBlock(
  block: WholePageBlock,
  alignment: BboxAlignKind,
  confidence: number,
): DetailedAlignedBlock {
  const fallback: AlignFallback =
    alignment === "unaligned" ? "unaligned" : "page_level";
  return {
    ...copyBlock(block),
    alignedBBox: null,
    alignment,
    confidence,
    fallback,
  };
}

function copyBlock(block: WholePageBlock): WholePageBlock {
  return {
    blockId: block.blockId,
    kind: block.kind,
    text: block.text,
    latex: block.latex,
    bbox: block.bbox,
  };
}

function toContractBlock(block: DetailedAlignedBlock): AlignedWholePageBlock {
  return {
    blockId: block.blockId,
    kind: block.kind,
    text: block.text,
    latex: block.latex,
    bbox: block.bbox,
    alignedBBox: block.alignedBBox,
    alignment: block.alignment,
  };
}
