import type { TextLayerGlyph, WholePageBlock } from "@oi/contracts";

import { sortGlyphsReadingOrder } from "./bbox-geometry.js";

export const MATCH_THRESHOLD = 0.75;

export type GlyphMatch = {
  readonly glyphs: readonly TextLayerGlyph[];
  readonly confidence: number;
};

export function normalizeMatchText(value: string): string {
  return value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/\\[a-z]+/g, "")
    .replace(/[${}^_]/g, "")
    .replace(/[^\p{L}\p{N}.=+-]/gu, "");
}

export function blockNeedle(block: WholePageBlock): string {
  if (block.text !== null && block.text.length > 0) {
    return normalizeMatchText(block.text);
  }
  if (block.latex !== null && block.latex.length > 0) {
    return normalizeMatchText(block.latex);
  }
  return "";
}

export function matchGlyphs(
  needle: string,
  candidates: readonly TextLayerGlyph[],
): GlyphMatch | null {
  if (needle.length === 0 || candidates.length === 0) {
    return null;
  }
  const ordered = sortGlyphsReadingOrder(candidates);
  const contained = matchContained(needle, ordered);
  if (contained !== null) {
    return contained;
  }
  return matchByCoverage(needle, ordered);
}

function matchContained(
  needle: string,
  ordered: readonly TextLayerGlyph[],
): GlyphMatch | null {
  const spans = glyphSpans(ordered);
  const haystack = spans.map((span) => span.text).join("");
  const start = haystack.indexOf(needle);
  if (start < 0) {
    return null;
  }
  const end = start + needle.length;
  const glyphs = spans
    .filter((span) => span.end > start && span.start < end)
    .map((span) => span.glyph);
  if (glyphs.length === 0) {
    return null;
  }
  return { glyphs, confidence: 1 };
}

function matchByCoverage(
  needle: string,
  ordered: readonly TextLayerGlyph[],
): GlyphMatch | null {
  const haystack = ordered
    .map((glyph) => normalizeMatchText(glyph.text))
    .join("");
  const confidence = coverageScore(haystack, needle);
  if (confidence < MATCH_THRESHOLD) {
    return null;
  }
  return { glyphs: ordered, confidence };
}

function coverageScore(haystack: string, needle: string): number {
  if (needle.length === 0) {
    return 0;
  }
  return lcsLength(haystack, needle) / needle.length;
}

function lcsLength(left: string, right: string): number {
  const rows = left.length;
  const cols = right.length;
  let previous = Array.from({ length: cols + 1 }, () => 0);
  for (let i = 1; i <= rows; i += 1) {
    const current = Array.from({ length: cols + 1 }, () => 0);
    for (let j = 1; j <= cols; j += 1) {
      current[j] = lcsCell(left, right, previous, current, i, j);
    }
    previous = current;
  }
  return previous[cols] ?? 0;
}

function lcsCell(
  left: string,
  right: string,
  previous: readonly number[],
  current: readonly number[],
  i: number,
  j: number,
): number {
  if (left[i - 1] === right[j - 1]) {
    return (previous[j - 1] ?? 0) + 1;
  }
  return Math.max(previous[j] ?? 0, current[j - 1] ?? 0);
}

type GlyphSpan = {
  readonly glyph: TextLayerGlyph;
  readonly text: string;
  readonly start: number;
  readonly end: number;
};

function glyphSpans(ordered: readonly TextLayerGlyph[]): GlyphSpan[] {
  const spans: GlyphSpan[] = [];
  let cursor = 0;
  for (const glyph of ordered) {
    const text = normalizeMatchText(glyph.text);
    const start = cursor;
    cursor += text.length;
    spans.push({ glyph, text, start, end: cursor });
  }
  return spans;
}
