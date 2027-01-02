import { paintPdfTextLayer } from "./pdf-text-layer.js";
import {
  PROVISIONAL_PAGE_PIXEL_CAP,
  renderSize,
  type PageBox,
} from "./render-scale.js";
import { PDF_WASM_URL } from "./worker-src.js";

export type PdfLoadingTask = {
  readonly promise: Promise<PdfDocument>;
  destroy(): Promise<void>;
};

export type PdfDocument = {
  readonly numPages: number;
  getPage(pageNumber: number): Promise<PdfPage>;
};

export type PdfPage = {
  getViewport(params: { readonly scale: number }): {
    readonly width: number;
    readonly height: number;
    readonly scale?: number;
    readonly rotation?: number;
    readonly rawDims?: {
      readonly pageWidth: number;
      readonly pageHeight: number;
      readonly pageX: number;
      readonly pageY: number;
    };
  };
  getTextContent?: () => Promise<{
    readonly items: readonly {
      readonly str?: string;
      readonly transform?: readonly number[];
      readonly width?: number;
      readonly height?: number;
    }[];
  }>;
  render(params: {
    readonly canvasContext: CanvasRenderingContext2D;
    readonly canvas: HTMLCanvasElement;
    readonly viewport: { readonly width: number; readonly height: number };
  }): PdfRenderTask;
};

export type PdfRenderTask = {
  readonly promise: Promise<void>;
  cancel(): void;
};

export type PdfOpenParams = {
  readonly data: Uint8Array;
  readonly isEvalSupported: false;
  readonly wasmUrl: string;
  readonly useWasm: false;
};

export type PdfSource = {
  getDocument(params: PdfOpenParams): PdfLoadingTask;
};

export type PdfSession = {
  readonly pageCount: number;
  readonly boxes: readonly PageBox[];
  paint(
    page: number,
    canvas: HTMLCanvasElement,
    zoom: number,
    textLayer?: HTMLElement,
  ): Promise<void>;
  cancel(canvas: HTMLCanvasElement): void;
  close(): Promise<void>;
};

export function paintErrorIsQuiet(error: unknown): boolean {
  return errorName(error) === "RenderingCancelledException";
}

type Renders = Map<HTMLCanvasElement, PdfRenderTask>;

export async function openPdfSession(
  bytes: Uint8Array,
  source: PdfSource,
): Promise<PdfSession | undefined> {
  const task = startTask(source, bytes);
  if (task === undefined) {
    return undefined;
  }
  void task.promise.catch(() => undefined);
  try {
    const doc = await task.promise;
    if (!Number.isInteger(doc.numPages) || doc.numPages < 1) {
      await destroyTask(task);
      return undefined;
    }
    return createPdfSession(doc, task, await loadBoxes(doc));
  } catch {
    await destroyTask(task);
    return undefined;
  }
}

export function createPdfSession(
  doc: PdfDocument,
  task: PdfLoadingTask,
  boxes: readonly PageBox[] = [],
): PdfSession {
  const renders: Renders = new Map();
  const tokens = new WeakMap<HTMLCanvasElement, number>();
  let closed = false;
  return {
    pageCount: doc.numPages,
    boxes,
    paint(page, canvas, zoom, textLayer) {
      if (closed) {
        return Promise.resolve();
      }
      return paintCanvas({
        doc,
        pageNumber: page,
        canvas,
        zoom,
        textLayer,
        renders,
        tokens,
        isClosed: () => closed,
      });
    },
    cancel(canvas) {
      tokens.set(canvas, (tokens.get(canvas) ?? 0) + 1);
      cancelRender(renders, canvas);
    },
    close() {
      if (closed) {
        return Promise.resolve();
      }
      closed = true;
      cancelAll(renders);
      return releaseDocument(task);
    },
  };
}

type PaintRequest = {
  readonly doc: PdfDocument;
  readonly pageNumber: number;
  readonly canvas: HTMLCanvasElement;
  readonly zoom: number;
  readonly textLayer: HTMLElement | undefined;
  readonly renders: Renders;
  readonly tokens: WeakMap<HTMLCanvasElement, number>;
  readonly isClosed: () => boolean;
};

async function paintCanvas(request: PaintRequest): Promise<void> {
  const token = (request.tokens.get(request.canvas) ?? 0) + 1;
  request.tokens.set(request.canvas, token);
  cancelRender(request.renders, request.canvas);
  try {
    const page = await request.doc.getPage(request.pageNumber);
    if (paintStopped(request, token)) {
      return;
    }
    await drawPage(request, page);
    if (paintStopped(request, token) || request.textLayer === undefined) {
      return;
    }
    try {
      await paintPdfTextLayer(page, request.textLayer, request.zoom);
    } catch {
      request.textLayer.replaceChildren();
    }
  } catch (error) {
    if (request.isClosed() || isCancelled(error)) {
      return;
    }
    throw error;
  }
}

async function drawPage(request: PaintRequest, page: PdfPage): Promise<void> {
  const logical = page.getViewport({ scale: 1 });
  const size = renderSize({
    pageWidth: logical.width,
    pageHeight: logical.height,
    zoom: request.zoom,
    dpr: deviceRatio(),
    pixelCap: PROVISIONAL_PAGE_PIXEL_CAP,
  });
  request.canvas.width = size.backingWidth;
  request.canvas.height = size.backingHeight;
  request.canvas.style.width = `${String(size.cssWidth)}px`;
  request.canvas.style.height = `${String(size.cssHeight)}px`;
  const viewport = page.getViewport({ scale: size.scale });
  const context = request.canvas.getContext("2d");
  if (context === null) {
    console.error(new Error("2d context missing"));
    return;
  }
  const render = page.render({
    canvasContext: context,
    canvas: request.canvas,
    viewport,
  });
  request.renders.set(request.canvas, render);
  try {
    await render.promise;
  } finally {
    if (request.renders.get(request.canvas) === render) {
      request.renders.delete(request.canvas);
    }
  }
}

async function loadBoxes(doc: PdfDocument): Promise<PageBox[]> {
  const boxes: PageBox[] = [];
  for (let page = 1; page <= doc.numPages; page += 1) {
    const item = await doc.getPage(page);
    const view = item.getViewport({ scale: 1 });
    boxes.push({ width: view.width, height: view.height });
  }
  return boxes;
}

function deviceRatio(): number {
  const ratio = globalThis.devicePixelRatio;
  if (typeof ratio !== "number" || !Number.isFinite(ratio) || ratio <= 0) {
    return 1;
  }
  return ratio;
}

function paintStopped(request: PaintRequest, token: number): boolean {
  return request.isClosed() || request.tokens.get(request.canvas) !== token;
}

function cancelRender(renders: Renders, canvas: HTMLCanvasElement): void {
  const current = renders.get(canvas);
  if (current === undefined) {
    return;
  }
  renders.delete(canvas);
  current.cancel();
}

function cancelAll(renders: Renders): void {
  for (const canvas of [...renders.keys()]) {
    cancelRender(renders, canvas);
  }
}

function releaseDocument(task: PdfLoadingTask): Promise<void> {
  // pdf.js 6.5.438 的 PDFDocumentProxy 没有 destroy。
  // loadingTask.destroy 会拆掉 transport 和 worker。
  return destroyTask(task);
}

async function destroyTask(task: PdfLoadingTask): Promise<void> {
  try {
    await task.destroy();
  } catch {
    return undefined;
  }
}

function startTask(
  source: PdfSource,
  bytes: Uint8Array,
): PdfLoadingTask | undefined {
  try {
    return source.getDocument({
      data: bytes,
      isEvalSupported: false,
      wasmUrl: PDF_WASM_URL,
      useWasm: false,
    });
  } catch {
    return undefined;
  }
}

function isCancelled(error: unknown): boolean {
  return errorName(error) === "RenderingCancelledException";
}

function errorName(error: unknown): string | undefined {
  if (typeof error !== "object" || error === null || !("name" in error)) {
    return undefined;
  }
  return typeof error.name === "string" ? error.name : undefined;
}
