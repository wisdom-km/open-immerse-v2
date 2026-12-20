/**
 * 与 `packages/contracts/src/route.ts` 的 `NormalizedBBox` 同形：
 * 0–1，左上原点。desktop 包未声明 `@oi/contracts`，这里只复述形状。
 */
export type NormalizedBBox = Readonly<{
  x: number;
  y: number;
  width: number;
  height: number;
}>;

/** 与契约 `TextLayerGlyph` 同形，供 `document/bbox-align` 消费。 */
export type TextLayerGlyph = Readonly<{
  text: string;
  bbox: NormalizedBBox;
}>;

export type PdfExtractErrorCode =
  | "invalid_options"
  | "invalid_page"
  | "canvas_unavailable"
  | "render_failed"
  | "encode_failed"
  | "text_extract_failed";

export type PdfExtractError = Readonly<{
  code: PdfExtractErrorCode;
}>;

export type PdfExtractResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: PdfExtractError };

export type PdfViewportPort = {
  readonly width: number;
  readonly height: number;
  readonly rotation: number;
  convertToViewportPoint(x: number, y: number): readonly number[];
};

export type PdfTextItemPort = {
  readonly str: string;
  readonly dir: string;
  readonly transform: readonly number[];
  readonly width: number;
  readonly height: number;
  readonly fontName: string;
  readonly hasEOL: boolean;
};

export type PdfTextContentPort = {
  readonly items: readonly unknown[];
};

export type PdfRenderTaskPort = {
  readonly promise: Promise<void>;
};

export type PdfPagePort = {
  readonly rotate: number;
  getViewport(params: { readonly scale: number }): PdfViewportPort;
  render(params: {
    readonly canvasContext: CanvasRenderingContext2D;
    readonly canvas: PageCanvasPort;
    readonly viewport: PdfViewportPort;
  }): PdfRenderTaskPort;
  getTextContent(): Promise<PdfTextContentPort>;
};

export type PageCanvasPort = {
  width: number;
  height: number;
  getContext(contextId: "2d"): CanvasRenderingContext2D | null;
  toDataURL(type?: string, quality?: number): string;
};

export type CanvasFactory = {
  create(width: number, height: number): PageCanvasPort;
};

export type PageImageFormat = "png" | "jpeg";

export type RenderPageImageOptions = Readonly<{
  dpi: number;
  maxEdgePx: number;
  format: PageImageFormat;
  jpegQuality?: number;
  canvasFactory: CanvasFactory;
}>;

export type PageImageExtract = Readonly<{
  page: number;
  pageWidthPt: number;
  pageHeightPt: number;
  pixelWidth: number;
  pixelHeight: number;
  scale: number;
  dpi: number;
  rotation: number;
  mimeType: "image/png" | "image/jpeg";
  dataUrl: string;
  bytes: Uint8Array;
}>;

export type TextLayerSpan = Readonly<{
  text: string;
  bbox: NormalizedBBox;
  orderIndex: number;
  lineIndex: number;
  fontName: string;
  fontHeight: number;
  dir: string;
  hasEOL: boolean;
}>;

export type PageTextSpanExtract = Readonly<{
  page: number;
  pageWidthPt: number;
  pageHeightPt: number;
  rotation: number;
  spans: readonly TextLayerSpan[];
  glyphs: readonly TextLayerGlyph[];
}>;
