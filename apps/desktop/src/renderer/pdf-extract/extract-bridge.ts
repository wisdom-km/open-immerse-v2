import { extractTextSpans } from "./extract-text-spans.js";
import type {
  CanvasFactory,
  PageImageFormat,
  PdfExtractErrorCode,
  PdfPagePort,
  RenderPageImageOptions,
  TextLayerGlyph,
  TextLayerSpan,
} from "./pdf-extract-port.js";
import { renderPageImage } from "./render-page-image.js";

/**
 * 形状对齐 `packages/contracts/src/ipc/pdf-extract.ts`。
 * desktop 未声明 `@oi/contracts`，这里只复述，不从契约包导入。
 * `pdfExtract.onExtractPage` / `pdfExtract.submitPageExtract` 的 expose 为 false，
 * 不在 `window.oi` 上；本批不能改 preload，通道由调用方注入。
 */

export type PdfExtractFailureCode =
  | PdfExtractErrorCode
  | "not_found"
  | "cancelled";

export type PdfExtractTextLayer = "trusted" | "untrusted" | "none";

export type PdfExtractPageRequest = Readonly<{
  requestId: string;
  documentId: string;
  page: number;
}>;

export type PdfExtractSubmitSuccess = Readonly<{
  requestId: string;
  documentId: string;
  page: number;
  pageCount: number;
  ok: true;
  assetId: string;
  mimeType: "image/png" | "image/jpeg";
  textLayer: PdfExtractTextLayer;
  glyphs: readonly TextLayerGlyph[];
  spans: readonly TextLayerSpan[];
}>;

export type PdfExtractSubmitFailure = Readonly<{
  requestId: string;
  documentId: string;
  page: number;
  pageCount: number | null;
  ok: false;
  code: PdfExtractFailureCode;
  retryable: boolean;
}>;

export type PdfExtractSubmitRequest =
  | PdfExtractSubmitSuccess
  | PdfExtractSubmitFailure;

export type PdfExtractLoadedDocument = Readonly<{
  pageCount: number;
  getPage(page: number): Promise<PdfPagePort | null>;
}>;

export type PdfExtractRenderOptions = Readonly<{
  dpi: number;
  maxEdgePx: number;
  format: PageImageFormat;
  jpegQuality?: number;
  canvasFactory: CanvasFactory;
}>;

export type PdfExtractBridgeDeps = Readonly<{
  subscribeExtractPage(listener: (payload: unknown) => void): () => void;
  submitPageExtract(payload: PdfExtractSubmitRequest): Promise<unknown>;
  loadDocument(documentId: string): Promise<PdfExtractLoadedDocument | null>;
  registerPageImage(input: {
    readonly documentId: string;
    readonly page: number;
    readonly mimeType: "image/png" | "image/jpeg";
    readonly bytes: Uint8Array;
  }): Promise<string>;
  dropPageImage?(assetId: string): void;
  clearPageImages?(): void;
  render: PdfExtractRenderOptions;
  classifyTextLayer?(input: {
    readonly glyphs: readonly TextLayerGlyph[];
    readonly spans: readonly TextLayerSpan[];
  }): PdfExtractTextLayer;
}>;

export type PdfExtractBridge = Readonly<{
  dispose(): void;
}>;

const DOCUMENT_ID = /^[0-9a-f]{64}$/;
const ASSET_ID = /^[^/\\]+$/;

type Inflight = {
  readonly request: PdfExtractPageRequest;
  cancelled: boolean;
  submitted: boolean;
  pageCount: number | null;
  assetId: string | null;
};

export function createPdfExtractBridge(
  deps: PdfExtractBridgeDeps,
): PdfExtractBridge {
  const inflight = new Map<string, Inflight>();
  const completed = new Map<string, PdfExtractSubmitRequest>();
  const state = { disposed: false };
  const unsubscribe = deps.subscribeExtractPage((payload) => {
    void handle(payload);
  });

  return {
    dispose() {
      if (state.disposed) {
        return;
      }
      state.disposed = true;
      unsubscribe();
      for (const ticket of inflight.values()) {
        cancelTicket(ticket);
        releaseAsset(ticket);
      }
      inflight.clear();
      completed.clear();
      deps.clearPageImages?.();
    },
  };

  async function handle(payload: unknown): Promise<void> {
    if (state.disposed) {
      return;
    }
    const request = readRequest(payload);
    if (request === null) {
      return;
    }
    if (!isClosedRequest(payload)) {
      await submit(failure(request, "invalid_options", null), undefined);
      return;
    }
    const cached = completed.get(request.requestId);
    if (cached !== undefined) {
      await submit(cached, undefined);
      return;
    }
    if (inflight.has(request.requestId)) {
      return;
    }
    const ticket: Inflight = {
      request,
      cancelled: false,
      submitted: false,
      pageCount: null,
      assetId: null,
    };
    inflight.set(request.requestId, ticket);
    try {
      const result = await extractPage(ticket);
      finish(ticket, result);
    } catch {
      releaseAsset(ticket);
      finish(ticket, failure(request, "render_failed", ticket.pageCount));
    } finally {
      inflight.delete(request.requestId);
    }
  }

  async function extractPage(
    ticket: Inflight,
  ): Promise<PdfExtractSubmitRequest> {
    const request = ticket.request;
    const loaded = await deps.loadDocument(request.documentId);
    const stopped = aborted(ticket, null);
    if (stopped !== null) {
      return stopped;
    }
    if (loaded === null || !isPageCount(loaded.pageCount)) {
      return failure(request, "not_found", null);
    }
    ticket.pageCount = loaded.pageCount;
    if (request.page > loaded.pageCount) {
      return failure(request, "invalid_page", loaded.pageCount);
    }
    const page = await loaded.getPage(request.page);
    const afterPage = aborted(ticket, loaded.pageCount);
    if (afterPage !== null) {
      return afterPage;
    }
    if (page === null) {
      return failure(request, "not_found", loaded.pageCount);
    }
    return extractLoadedPage(ticket, page, loaded.pageCount);
  }

  async function extractLoadedPage(
    ticket: Inflight,
    page: PdfPagePort,
    pageCount: number,
  ): Promise<PdfExtractSubmitRequest> {
    const request = ticket.request;
    const text = await extractTextSpans(page, request.page);
    const afterText = aborted(ticket, pageCount);
    if (afterText !== null) {
      return afterText;
    }
    if (!text.ok) {
      return failure(request, text.error.code, pageCount);
    }
    const image = await renderPageImage(
      page,
      request.page,
      renderOptions(deps.render),
    );
    const afterImage = aborted(ticket, pageCount);
    if (afterImage !== null) {
      return afterImage;
    }
    if (!image.ok) {
      return failure(request, image.error.code, pageCount);
    }
    const assetId = await registerImage(ticket, image.value);
    const afterRegister = aborted(ticket, pageCount);
    if (afterRegister !== null) {
      releaseAsset(ticket);
      return afterRegister;
    }
    if (assetId === null) {
      return failure(request, "encode_failed", pageCount);
    }
    return {
      requestId: request.requestId,
      documentId: request.documentId,
      page: request.page,
      pageCount,
      ok: true,
      assetId,
      mimeType: image.value.mimeType,
      textLayer: textLayerOf(text.value.glyphs, text.value.spans),
      glyphs: text.value.glyphs,
      spans: text.value.spans,
    };
  }

  async function registerImage(
    ticket: Inflight,
    image: {
      readonly mimeType: "image/png" | "image/jpeg";
      readonly bytes: Uint8Array;
    },
  ): Promise<string | null> {
    const request = ticket.request;
    try {
      const assetId = await deps.registerPageImage({
        documentId: request.documentId,
        page: request.page,
        mimeType: image.mimeType,
        bytes: image.bytes,
      });
      ticket.assetId = assetId;
      return ASSET_ID.test(assetId) ? assetId : null;
    } catch {
      return null;
    }
  }

  function textLayerOf(
    glyphs: readonly TextLayerGlyph[],
    spans: readonly TextLayerSpan[],
  ): PdfExtractTextLayer {
    const classified = deps.classifyTextLayer?.({ glyphs, spans });
    if (
      classified === "trusted" ||
      classified === "untrusted" ||
      classified === "none"
    ) {
      return classified;
    }
    return glyphs.length === 0 ? "none" : "trusted";
  }

  function aborted(
    ticket: Inflight,
    pageCount: number | null,
  ): PdfExtractSubmitFailure | null {
    if (!ticket.cancelled && !state.disposed) {
      return null;
    }
    return failure(ticket.request, "cancelled", pageCount);
  }

  function finish(ticket: Inflight, result: PdfExtractSubmitRequest): void {
    if (ticket.submitted || state.disposed) {
      if (!ticket.submitted && state.disposed) {
        cancelTicket(ticket);
      }
      return;
    }
    const payload = ticket.cancelled
      ? failure(ticket.request, "cancelled", ticket.pageCount)
      : result;
    if (!payload.ok) {
      releaseAsset(ticket);
    }
    ticket.submitted = true;
    completed.set(ticket.request.requestId, payload);
    void submit(payload, ticket);
  }

  function cancelTicket(ticket: Inflight): void {
    ticket.cancelled = true;
    if (ticket.submitted) {
      return;
    }
    ticket.submitted = true;
    releaseAsset(ticket);
    const payload = failure(ticket.request, "cancelled", ticket.pageCount);
    completed.set(ticket.request.requestId, payload);
    void submit(payload, ticket);
  }

  async function submit(
    payload: PdfExtractSubmitRequest,
    ticket: Inflight | undefined,
  ): Promise<void> {
    try {
      await deps.submitPageExtract(payload);
    } catch {
      if (ticket !== undefined) {
        releaseAsset(ticket);
      }
      // 提交失败留给同一 requestId 的再次投递；这里不重试、不记正文。
    }
  }

  function releaseAsset(ticket: Inflight): void {
    const assetId = ticket.assetId;
    if (assetId === null) {
      return;
    }
    ticket.assetId = null;
    deps.dropPageImage?.(assetId);
  }
}

function renderOptions(
  render: PdfExtractRenderOptions,
): RenderPageImageOptions {
  if (render.jpegQuality === undefined) {
    return {
      dpi: render.dpi,
      maxEdgePx: render.maxEdgePx,
      format: render.format,
      canvasFactory: render.canvasFactory,
    };
  }
  return {
    dpi: render.dpi,
    maxEdgePx: render.maxEdgePx,
    format: render.format,
    jpegQuality: render.jpegQuality,
    canvasFactory: render.canvasFactory,
  };
}

function readRequest(payload: unknown): PdfExtractPageRequest | null {
  if (!isRecord(payload)) {
    return null;
  }
  const requestId = payload.requestId;
  const documentId = payload.documentId;
  const page = payload.page;
  if (typeof requestId !== "string" || requestId.length < 1) {
    return null;
  }
  if (typeof documentId !== "string" || !DOCUMENT_ID.test(documentId)) {
    return null;
  }
  if (!isPageNumber(page)) {
    return null;
  }
  return { requestId, documentId, page };
}

function isClosedRequest(payload: unknown): boolean {
  if (!isRecord(payload)) {
    return false;
  }
  return Object.keys(payload).every(
    (key) => key === "requestId" || key === "documentId" || key === "page",
  );
}

function failure(
  request: PdfExtractPageRequest,
  code: PdfExtractFailureCode,
  pageCount: number | null,
): PdfExtractSubmitFailure {
  return {
    requestId: request.requestId,
    documentId: request.documentId,
    page: request.page,
    pageCount,
    ok: false,
    code,
    retryable: retryableOf(code),
  };
}

function retryableOf(code: PdfExtractFailureCode): boolean {
  return (
    code === "canvas_unavailable" ||
    code === "render_failed" ||
    code === "encode_failed" ||
    code === "text_extract_failed"
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isPageNumber(page: unknown): page is number {
  return (
    typeof page === "number" &&
    Number.isInteger(page) &&
    page >= 1 &&
    page <= Number.MAX_SAFE_INTEGER
  );
}

function isPageCount(pageCount: number): boolean {
  return isPageNumber(pageCount);
}
