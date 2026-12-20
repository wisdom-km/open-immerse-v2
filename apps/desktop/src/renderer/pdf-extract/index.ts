export { extractTextSpans } from "./extract-text-spans.js";
export { pageImageScale, PDF_POINTS_PER_INCH } from "./page-image-scale.js";
export { renderPageImage } from "./render-page-image.js";
export type {
  CanvasFactory,
  NormalizedBBox,
  PageCanvasPort,
  PageImageExtract,
  PageImageFormat,
  PageTextSpanExtract,
  PdfExtractError,
  PdfExtractErrorCode,
  PdfExtractResult,
  PdfPagePort,
  PdfTextContentPort,
  PdfTextItemPort,
  PdfViewportPort,
  RenderPageImageOptions,
  TextLayerGlyph,
  TextLayerSpan,
} from "./pdf-extract-port.js";
