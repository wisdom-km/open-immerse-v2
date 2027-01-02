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
  getTextContent?: () => Promise<{ readonly items: readonly unknown[] }>;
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
  const textContent = asTextContent(await readText.call(page));
  const viewport = page.getViewport({ scale: zoom });
  if (canUsePdfTextLayer(viewport) && canvasContextAvailable()) {
    try {
      const layer = new TextLayer({
        textContentSource: textContent as never,
        container,
        viewport: viewport as never,
      });
      await layer.render();
      return;
    } catch {
      container.replaceChildren();
    }
  }
  paintFallbackSpans(container, textContent, viewport, zoom);
}

function canvasContextAvailable(): boolean {
  try {
    return document.createElement("canvas").getContext("2d") !== null;
  } catch {
    return false;
  }
}

function canUsePdfTextLayer(viewport: PdfTextViewport): boolean {
  return viewport.rawDims !== undefined && typeof viewport.scale === "number";
}

function asTextContent(value: {
  readonly items: readonly unknown[];
}): PdfTextContent {
  return {
    items: value.items.map(asTextItem),
  };
}

function asTextItem(value: unknown): PdfTextItem {
  if (typeof value !== "object" || value === null) {
    return {};
  }
  const item = value as {
    str?: unknown;
    transform?: unknown;
    width?: unknown;
    height?: unknown;
  };
  return {
    ...(typeof item.str === "string" ? { str: item.str } : {}),
    ...(isNumberList(item.transform) ? { transform: item.transform } : {}),
    ...(typeof item.width === "number" ? { width: item.width } : {}),
    ...(typeof item.height === "number" ? { height: item.height } : {}),
  };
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
