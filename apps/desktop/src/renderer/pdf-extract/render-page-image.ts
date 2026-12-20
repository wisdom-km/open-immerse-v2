import { bytesFromDataUrl, releaseCanvas } from "./canvas-bytes.js";
import { pageImageScale } from "./page-image-scale.js";
import type {
  PageCanvasPort,
  PageImageExtract,
  PageImageFormat,
  PdfExtractErrorCode,
  PdfExtractResult,
  PdfPagePort,
  RenderPageImageOptions,
} from "./pdf-extract-port.js";

export async function renderPageImage(
  page: PdfPagePort,
  pageNumber: number,
  options: RenderPageImageOptions,
): Promise<PdfExtractResult<PageImageExtract>> {
  if (!isPageNumber(pageNumber) || !validOptions(options)) {
    return fail(isPageNumber(pageNumber) ? "invalid_options" : "invalid_page");
  }
  const base = page.getViewport({ scale: 1 });
  const sized = pageImageScale({
    pageWidthPt: base.width,
    pageHeightPt: base.height,
    dpi: options.dpi,
    maxEdgePx: options.maxEdgePx,
  });
  if (sized === undefined) {
    return fail("invalid_page");
  }
  const canvas = options.canvasFactory.create(
    sized.pixelWidth,
    sized.pixelHeight,
  );
  try {
    return await paintAndEncode(page, pageNumber, options, base, sized, canvas);
  } finally {
    releaseCanvas(canvas);
  }
}

async function paintAndEncode(
  page: PdfPagePort,
  pageNumber: number,
  options: RenderPageImageOptions,
  base: {
    readonly width: number;
    readonly height: number;
    readonly rotation: number;
  },
  sized: {
    readonly scale: number;
    readonly pixelWidth: number;
    readonly pixelHeight: number;
  },
  canvas: PageCanvasPort,
): Promise<PdfExtractResult<PageImageExtract>> {
  const context = canvas.getContext("2d");
  if (context === null) {
    return fail("canvas_unavailable");
  }
  const viewport = page.getViewport({ scale: sized.scale });
  try {
    await page.render({ canvasContext: context, canvas, viewport }).promise;
  } catch {
    return fail("render_failed");
  }
  return encodeCanvas(pageNumber, options, base, sized, canvas);
}

function encodeCanvas(
  pageNumber: number,
  options: RenderPageImageOptions,
  base: {
    readonly width: number;
    readonly height: number;
    readonly rotation: number;
  },
  sized: {
    readonly scale: number;
    readonly pixelWidth: number;
    readonly pixelHeight: number;
  },
  canvas: PageCanvasPort,
): PdfExtractResult<PageImageExtract> {
  const mimeType = mimeOf(options.format);
  let dataUrl: string;
  try {
    dataUrl = dataUrlOf(canvas, options);
  } catch {
    return fail("encode_failed");
  }
  const bytes = bytesFromDataUrl(dataUrl);
  if (bytes === undefined) {
    return fail("encode_failed");
  }
  return {
    ok: true,
    value: {
      page: pageNumber,
      pageWidthPt: base.width,
      pageHeightPt: base.height,
      pixelWidth: sized.pixelWidth,
      pixelHeight: sized.pixelHeight,
      scale: sized.scale,
      dpi: options.dpi,
      rotation: base.rotation,
      mimeType,
      dataUrl,
      bytes,
    },
  };
}

function dataUrlOf(
  canvas: PageCanvasPort,
  options: RenderPageImageOptions,
): string {
  const mimeType = mimeOf(options.format);
  if (options.format === "jpeg" && options.jpegQuality !== undefined) {
    return canvas.toDataURL(mimeType, options.jpegQuality);
  }
  return canvas.toDataURL(mimeType);
}

function mimeOf(format: PageImageFormat): "image/png" | "image/jpeg" {
  return format === "jpeg" ? "image/jpeg" : "image/png";
}

function validOptions(options: RenderPageImageOptions): boolean {
  if (
    options.jpegQuality !== undefined &&
    (!Number.isFinite(options.jpegQuality) ||
      options.jpegQuality < 0 ||
      options.jpegQuality > 1)
  ) {
    return false;
  }
  return (
    Number.isFinite(options.dpi) &&
    options.dpi > 0 &&
    Number.isFinite(options.maxEdgePx) &&
    options.maxEdgePx > 0
  );
}

function isPageNumber(pageNumber: number): boolean {
  return Number.isInteger(pageNumber) && pageNumber >= 1;
}

function fail(code: PdfExtractErrorCode): PdfExtractResult<never> {
  return { ok: false, error: { code } };
}
