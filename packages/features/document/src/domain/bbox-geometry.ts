import type { NormalizedBBox, TextLayerGlyph } from "@oi/contracts";

export const BBOX_PAD = 0.02;
export const LINE_SLOP = 0.01;
const PROJECTION_JOIN = 0.02;

export function clamp01(value: number): number {
  if (value < 0) {
    return 0;
  }
  if (value > 1) {
    return 1;
  }
  return value;
}

export function unionBBox(
  boxes: readonly NormalizedBBox[],
): NormalizedBBox | null {
  if (boxes.length === 0) {
    return null;
  }
  let minX = 1;
  let minY = 1;
  let maxX = 0;
  let maxY = 0;
  for (const box of boxes) {
    minX = Math.min(minX, box.x);
    minY = Math.min(minY, box.y);
    maxX = Math.max(maxX, box.x + box.width);
    maxY = Math.max(maxY, box.y + box.height);
  }
  return boxFromEdges(minX, minY, maxX, maxY);
}

export function overlapsPadded(
  block: NormalizedBBox,
  glyph: NormalizedBBox,
  pad: number,
): boolean {
  const blockRight = block.x + block.width + pad;
  const blockBottom = block.y + block.height + pad;
  const glyphRight = glyph.x + glyph.width;
  const glyphBottom = glyph.y + glyph.height;
  return (
    block.x - pad < glyphRight &&
    glyph.x < blockRight &&
    block.y - pad < glyphBottom &&
    glyph.y < blockBottom
  );
}

export function sortGlyphsReadingOrder(
  glyphs: readonly TextLayerGlyph[],
): TextLayerGlyph[] {
  return [...glyphs].sort(compareGlyphs);
}

export function columnGlyphGroups(
  glyphs: readonly TextLayerGlyph[],
): TextLayerGlyph[][] {
  if (glyphs.length === 0) {
    return [];
  }
  if (!occupiesMultipleLines(glyphs)) {
    return [[...glyphs]];
  }
  return splitByProjection(glyphs);
}

export function projectionClusters(
  glyphs: readonly TextLayerGlyph[],
): TextLayerGlyph[][] {
  if (glyphs.length === 0) {
    return [];
  }
  return splitByProjection(glyphs);
}

function occupiesMultipleLines(glyphs: readonly TextLayerGlyph[]): boolean {
  const ordered = [...glyphs].sort((left, right) => left.bbox.y - right.bbox.y);
  const first = ordered[0];
  if (first === undefined) {
    return false;
  }
  return ordered.some((glyph) => glyph.bbox.y - first.bbox.y > LINE_SLOP);
}

function splitByProjection(
  glyphs: readonly TextLayerGlyph[],
): TextLayerGlyph[][] {
  const bands = mergeProjection(glyphs);
  if (bands.length <= 1) {
    return [[...glyphs]];
  }
  return bands
    .map((band) => glyphs.filter((glyph) => overlapsBand(glyph, band)))
    .filter((group) => group.length > 0);
}

type ProjectionBand = {
  readonly start: number;
  readonly end: number;
};

function mergeProjection(glyphs: readonly TextLayerGlyph[]): ProjectionBand[] {
  const intervals = glyphs
    .map((glyph) => ({
      start: glyph.bbox.x,
      end: glyph.bbox.x + glyph.bbox.width,
    }))
    .sort((left, right) => left.start - right.start);
  const bands: ProjectionBand[] = [];
  for (const interval of intervals) {
    const last = bands[bands.length - 1];
    if (last !== undefined && interval.start <= last.end + PROJECTION_JOIN) {
      bands[bands.length - 1] = {
        start: last.start,
        end: Math.max(last.end, interval.end),
      };
      continue;
    }
    bands.push(interval);
  }
  return bands;
}

function overlapsBand(glyph: TextLayerGlyph, band: ProjectionBand): boolean {
  const start = glyph.bbox.x;
  const end = glyph.bbox.x + glyph.bbox.width;
  return start < band.end && band.start < end;
}

function compareGlyphs(left: TextLayerGlyph, right: TextLayerGlyph): number {
  const line = left.bbox.y - right.bbox.y;
  if (Math.abs(line) > LINE_SLOP) {
    return line;
  }
  return left.bbox.x - right.bbox.x;
}

function boxFromEdges(
  minX: number,
  minY: number,
  maxX: number,
  maxY: number,
): NormalizedBBox {
  const x = clamp01(minX);
  const y = clamp01(minY);
  const right = clamp01(maxX);
  const bottom = clamp01(maxY);
  return {
    x,
    y,
    width: Math.max(0, right - x),
    height: Math.max(0, bottom - y),
  };
}
