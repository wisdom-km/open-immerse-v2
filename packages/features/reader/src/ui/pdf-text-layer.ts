import { TextLayer } from "pdfjs-dist/legacy/build/pdf.mjs";

export type PdfTextItem = {
  readonly str?: string;
  readonly transform?: readonly number[];
  readonly width?: number;
  readonly height?: number;
};

export type PdfTextContent = {
  readonly items: readonly PdfTextItem[];
};

export type PdfTextViewport = {
  readonly width: number;
  readonly height: number;
  readonly scale?: number;
  readonly rotation?: number;
  readonly rawDims?: unknown;
};

export type PdfTextPage = {
  getViewport(params: { readonly scale: number }): PdfTextViewport;
  getTextContent?: () => Promise<unknown>;
};

export async function paintPdfTextLayer(
  page: PdfTextPage,
  container: HTMLElement,
  zoom: number,
): Promise<void> {
  container.replaceChildren();
  container.classList.add("textLayer", "oi-reader-text-layer");
  container.style.setProperty("--total-scale-factor", String(zoom));
  container.style.setProperty("--scale-factor", String(zoom));
  const readText = page.getTextContent;
  if (readText === undefined) {
    return;
  }
  const source = await readText.call(page);
  const textContent = asFallbackContent(source);
  const viewport = page.getViewport({ scale: zoom });
  if (
    canUsePdfTextLayer(viewport) &&
    canvasContextAvailable() &&
    canRenderPdfTextLayer(source)
  ) {
    try {
      await renderPdfTextLayer(source, container, viewport);
      if (paintedSpanCount(container) > 0) {
        return;
      }
    } catch {
      container.replaceChildren();
    }
  }
  paintFallbackSpans(container, textContent, viewport, zoom);
}

async function renderPdfTextLayer(
  source: unknown,
  container: HTMLElement,
  viewport: PdfTextViewport,
): Promise<void> {
  const layer = new TextLayer({
    textContentSource: source as never,
    container,
    viewport: viewport as never,
  });
  await layer.render();
}

function canRenderPdfTextLayer(source: unknown): boolean {
  if (
    !isRecord(source) ||
    !isRecord(source.styles) ||
    !Array.isArray(source.items)
  ) {
    return false;
  }
  const styles = source.styles;
  return source.items.every((item) => textItemHasStyle(item, styles));
}

function textItemHasStyle(
  item: unknown,
  styles: Record<string, unknown>,
): boolean {
  if (!isRecord(item) || typeof item.str !== "string") {
    return true;
  }
  return typeof item.fontName === "string" && isRecord(styles[item.fontName]);
}

function paintedSpanCount(container: HTMLElement): number {
  return [...container.querySelectorAll("span")].filter(
    (span) => span.textContent !== "",
  ).length;
}

function canvasContextAvailable(): boolean {
  try {
    const context = document.createElement("canvas").getContext("2d");
    return context !== null && typeof context.measureText === "function";
  } catch {
    return false;
  }
}

function canUsePdfTextLayer(viewport: PdfTextViewport): boolean {
  return viewport.rawDims !== undefined && typeof viewport.scale === "number";
}

function asFallbackContent(value: unknown): PdfTextContent {
  if (!isRecord(value) || !Array.isArray(value.items)) {
    return { items: [] };
  }
  return {
    items: value.items.map(asTextItem),
  };
}

function asTextItem(value: unknown): PdfTextItem {
  if (!isRecord(value)) {
    return {};
  }
  return {
    ...(typeof value.str === "string" ? { str: value.str } : {}),
    ...(isNumberList(value.transform) ? { transform: value.transform } : {}),
    ...(typeof value.width === "number" ? { width: value.width } : {}),
    ...(typeof value.height === "number" ? { height: value.height } : {}),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isNumberList(value: unknown): value is readonly number[] {
  return (
    Array.isArray(value) && value.every((entry) => typeof entry === "number")
  );
}

function paintFallbackSpans(
  container: HTMLElement,
  textContent: PdfTextContent,
  viewport: PdfTextViewport,
  zoom: number,
): void {
  const pageHeight = viewport.height / (viewport.scale ?? zoom);
  for (const item of textContent.items) {
    const text = item.str;
    const transform = item.transform;
    if (text === undefined || text === "" || transform === undefined) {
      continue;
    }
    const span = document.createElement("span");
    span.textContent = text;
    const left = (transform[4] ?? 0) * zoom;
    const baseline = (transform[5] ?? 0) * zoom;
    const height = (item.height ?? 12) * zoom;
    span.style.left = `${String(left)}px`;
    span.style.top = `${String(pageHeight * zoom - baseline - height)}px`;
    span.style.fontSize = `${String(height)}px`;
    container.append(span);
  }
}
