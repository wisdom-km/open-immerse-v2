import type { PageTextLayerExtract, TextLayerGlyph } from "@oi/contracts";

import { extractFormulaSpans } from "./formula-spans/formula-spans.js";
import type { ParagraphLine } from "./text-layer/paragraphs.js";
import { segmentParagraphs } from "./text-layer/paragraphs.js";
import type {
  PageTextLayer,
  ScanDetectFeatures,
} from "./text-layer/scan-detect.js";
import { detectScan } from "./text-layer/scan-detect.js";

export type WholePageTextLayerView = Readonly<{
  textLayer: PageTextLayer;
  paragraphs: readonly string[];
  formulaTexts: readonly string[];
}>;

export function readWholePageTextLayer(
  extract: PageTextLayerExtract,
): WholePageTextLayerView {
  const textLayer = detectScan(featuresFromExtract(extract));
  if (textLayer === "none" || extract.glyphs.length === 0) {
    return { textLayer, paragraphs: [], formulaTexts: [] };
  }
  const lines = glyphsToLines(extract.glyphs, extract.page);
  const segmented = segmentParagraphs({
    columnWidth: 1,
    columnLeft: 0,
    lines,
  });
  const paragraphs = segmented.paragraphs.map((paragraph) => paragraph.text);
  return {
    textLayer,
    paragraphs,
    formulaTexts: formulaTextsOf(paragraphs),
  };
}

export function featuresFromExtract(
  extract: PageTextLayerExtract,
): ScanDetectFeatures {
  const charCount = extract.glyphs.reduce(
    (sum, glyph) => sum + glyph.text.length,
    0,
  );
  if (extract.textLayer === "none" || charCount === 0) {
    return emptyFeatures();
  }
  if (extract.textLayer === "untrusted") {
    return {
      charCount,
      visibleCharRatio: 0.4,
      invisibleTextRatio: 0.9,
      largeImageCoverage: 0,
      charInImageRatio: 0,
    };
  }
  return {
    charCount,
    visibleCharRatio: 1,
    invisibleTextRatio: 0,
    largeImageCoverage: 0,
    charInImageRatio: 0,
  };
}

function emptyFeatures(): ScanDetectFeatures {
  return {
    charCount: 0,
    visibleCharRatio: 0,
    invisibleTextRatio: 0,
    largeImageCoverage: 0,
    charInImageRatio: 0,
  };
}

function glyphsToLines(
  glyphs: readonly TextLayerGlyph[],
  page: number,
): ParagraphLine[] {
  const ordered = [...glyphs].sort(compareGlyphs);
  const lines: ParagraphLine[] = [];
  for (const glyph of ordered) {
    const current = lines[lines.length - 1];
    if (current !== undefined && sameLine(current, glyph)) {
      lines[lines.length - 1] = mergeGlyph(current, glyph);
      continue;
    }
    lines.push(lineFromGlyph(glyph, page));
  }
  return lines;
}

function compareGlyphs(left: TextLayerGlyph, right: TextLayerGlyph): number {
  if (left.bbox.y !== right.bbox.y) {
    return left.bbox.y - right.bbox.y;
  }
  return left.bbox.x - right.bbox.x;
}

function sameLine(line: ParagraphLine, glyph: TextLayerGlyph): boolean {
  const overlap =
    Math.min(line.y + line.height, glyph.bbox.y + glyph.bbox.height) -
    Math.max(line.y, glyph.bbox.y);
  const minHeight = Math.min(line.height, glyph.bbox.height);
  return minHeight > 0 && overlap / minHeight >= 0.5;
}

function mergeGlyph(line: ParagraphLine, glyph: TextLayerGlyph): ParagraphLine {
  const right = Math.max(line.x + line.width, glyph.bbox.x + glyph.bbox.width);
  const bottom = Math.max(
    line.y + line.height,
    glyph.bbox.y + glyph.bbox.height,
  );
  const x = Math.min(line.x, glyph.bbox.x);
  const y = Math.min(line.y, glyph.bbox.y);
  const gap = glyph.bbox.x - (line.x + line.width);
  const joiner = gap > 0.01 ? " " : "";
  return {
    text: `${line.text}${joiner}${glyph.text}`,
    x,
    y,
    width: right - x,
    height: bottom - y,
    ...(line.page === undefined ? {} : { page: line.page }),
  };
}

function lineFromGlyph(glyph: TextLayerGlyph, page: number): ParagraphLine {
  return {
    text: glyph.text,
    x: glyph.bbox.x,
    y: glyph.bbox.y,
    width: glyph.bbox.width,
    height: glyph.bbox.height,
    page,
  };
}

function formulaTextsOf(paragraphs: readonly string[]): string[] {
  const found: string[] = [];
  for (const paragraph of paragraphs) {
    for (const span of extractFormulaSpans(paragraph).spans) {
      found.push(span.text);
    }
  }
  return found;
}
