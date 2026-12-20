import type { TextLayerGlyph, WholePageBlock } from "@oi/contracts";

import {
  columnGlyphGroups,
  projectionClusters,
  sortGlyphsReadingOrder,
} from "./bbox-geometry.js";

export const MATCH_THRESHOLD = 0.75;
const LCS_CELL_LIMIT = 1_000_000;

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
  let best: GlyphMatch | null = null;
  for (const group of columnGlyphGroups(candidates)) {
    const matched = refineMatch(
      needle,
      group,
      matchRun(needle, sortGlyphsReadingOrder(group)),
    );
    if (matched !== null && betterMatch(matched, best)) {
      best = matched;
    }
  }
  return best;
}

function refineMatch(
  needle: string,
  candidates: readonly TextLayerGlyph[],
  matched: GlyphMatch | null,
): GlyphMatch | null {
  if (matched === null) {
    return null;
  }
  if (projectionClusters(matched.glyphs).length <= 1) {
    return matched;
  }
  let best: GlyphMatch | null = null;
  for (const cluster of projectionClusters(candidates)) {
    const next = matchRun(needle, sortGlyphsReadingOrder(cluster));
    if (next !== null && betterMatch(next, best)) {
      best = next;
    }
  }
  return best ?? matched;
}

function matchRun(
  needle: string,
  ordered: readonly TextLayerGlyph[],
): GlyphMatch | null {
  const contained = matchContained(needle, ordered);
  if (contained !== null) {
    return contained;
  }
  return matchByCoverage(needle, ordered);
}

function betterMatch(next: GlyphMatch, best: GlyphMatch | null): boolean {
  if (best === null) {
    return true;
  }
  if (next.confidence !== best.confidence) {
    return next.confidence > best.confidence;
  }
  return next.glyphs.length < best.glyphs.length;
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
  const spans = glyphSpans(ordered);
  const haystack = spans.map((span) => span.text).join("");
  if (haystack.length * needle.length > LCS_CELL_LIMIT) {
    return null;
  }
  const matched = lcsHaystackIndexes(haystack, needle);
  const confidence = needle.length === 0 ? 0 : matched.length / needle.length;
  if (confidence < MATCH_THRESHOLD) {
    return null;
  }
  const glyphs = glyphsForIndexes(spans, matched);
  if (glyphs.length === 0) {
    return null;
  }
  return { glyphs, confidence };
}

function lcsHaystackIndexes(haystack: string, needle: string): number[] {
  const table = lcsTable(haystack, needle);
  const indexes: number[] = [];
  let hay = haystack.length;
  let need = needle.length;
  while (hay > 0 && need > 0) {
    const current = table[hay]?.[need] ?? 0;
    if ((table[hay - 1]?.[need] ?? 0) === current) {
      hay -= 1;
      continue;
    }
    if ((table[hay]?.[need - 1] ?? 0) === current) {
      need -= 1;
      continue;
    }
    indexes.push(hay - 1);
    hay -= 1;
    need -= 1;
  }
  return indexes.reverse();
}

function lcsTable(left: string, right: string): number[][] {
  const rows = left.length;
  const cols = right.length;
  const table = Array.from({ length: rows + 1 }, () =>
    Array.from({ length: cols + 1 }, () => 0),
  );
  for (let i = 1; i <= rows; i += 1) {
    for (let j = 1; j <= cols; j += 1) {
      const cell = table[i];
      if (cell === undefined) {
        continue;
      }
      cell[j] = lcsCell(left, right, table, i, j);
    }
  }
  return table;
}

function lcsCell(
  left: string,
  right: string,
  table: readonly (readonly number[])[],
  i: number,
  j: number,
): number {
  if (left[i - 1] === right[j - 1]) {
    return (table[i - 1]?.[j - 1] ?? 0) + 1;
  }
  return Math.max(table[i - 1]?.[j] ?? 0, table[i]?.[j - 1] ?? 0);
}

function glyphsForIndexes(
  spans: readonly GlyphSpan[],
  indexes: readonly number[],
): TextLayerGlyph[] {
  const picked: TextLayerGlyph[] = [];
  const seen = new Set<TextLayerGlyph>();
  for (const index of indexes) {
    const span = spans.find(
      (candidate) => index >= candidate.start && index < candidate.end,
    );
    if (span === undefined || span.text.length === 0 || seen.has(span.glyph)) {
      continue;
    }
    seen.add(span.glyph);
    picked.push(span.glyph);
  }
  return picked;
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
