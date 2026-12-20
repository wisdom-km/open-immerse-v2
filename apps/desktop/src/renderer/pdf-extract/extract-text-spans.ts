import type {
  PageTextSpanExtract,
  PdfExtractResult,
  PdfPagePort,
  PdfViewportPort,
  TextLayerGlyph,
  TextLayerSpan,
} from "./pdf-extract-port.js";
import { readTextItem, textItemBBox } from "./text-span-geometry.js";

export async function extractTextSpans(
  page: PdfPagePort,
  pageNumber: number,
): Promise<PdfExtractResult<PageTextSpanExtract>> {
  if (!Number.isInteger(pageNumber) || pageNumber < 1) {
    return { ok: false, error: { code: "invalid_page" } };
  }
  const viewport = page.getViewport({ scale: 1 });
  if (!positive(viewport.width) || !positive(viewport.height)) {
    return { ok: false, error: { code: "invalid_page" } };
  }
  let items: readonly unknown[];
  try {
    const content = await page.getTextContent();
    items = content.items;
  } catch {
    return { ok: false, error: { code: "text_extract_failed" } };
  }
  const spans = collectSpans(items, viewport);
  return {
    ok: true,
    value: {
      page: pageNumber,
      pageWidthPt: viewport.width,
      pageHeightPt: viewport.height,
      rotation: viewport.rotation,
      spans,
      glyphs: spans.map(toGlyph),
    },
  };
}

function collectSpans(
  items: readonly unknown[],
  viewport: PdfViewportPort,
): TextLayerSpan[] {
  const spans: TextLayerSpan[] = [];
  let lineIndex = 0;
  for (const raw of items) {
    const item = readTextItem(raw);
    if (item === undefined) {
      continue;
    }
    if (item.str.trim() === "") {
      if (item.hasEOL) {
        lineIndex += 1;
      }
      continue;
    }
    const bbox = textItemBBox(item, viewport);
    if (bbox === undefined) {
      if (item.hasEOL) {
        lineIndex += 1;
      }
      continue;
    }
    spans.push({
      text: item.str,
      bbox,
      orderIndex: spans.length,
      lineIndex,
      fontName: item.fontName,
      fontHeight: fontHeightOf(item.height, item.transform),
      dir: item.dir,
      hasEOL: item.hasEOL,
    });
    if (item.hasEOL) {
      lineIndex += 1;
    }
  }
  return spans;
}

function toGlyph(span: TextLayerSpan): TextLayerGlyph {
  return { text: span.text, bbox: span.bbox };
}

function fontHeightOf(height: number, transform: readonly number[]): number {
  if (Number.isFinite(height) && height > 0) {
    return height;
  }
  return Math.hypot(transform[2] ?? 0, transform[3] ?? 0);
}

function positive(value: number): boolean {
  return Number.isFinite(value) && value > 0;
}
