import type { PdfExtractLoadedDocument } from "./extract-bridge.js";
import type { PdfPagePort } from "./pdf-extract-port.js";

const PDF_WORKER_SRC = "oi-app://app/pdf.worker.js";
const PDF_WASM_URL = "oi-app://app/";

type PdfjsModule = {
  readonly GlobalWorkerOptions: { workerSrc: string };
  getDocument(params: {
    readonly data: Uint8Array;
    readonly wasmUrl: string;
    readonly useWasm: false;
  }): {
    readonly promise: Promise<unknown>;
  };
};

export async function loadExtractPdf(
  url: string,
): Promise<PdfExtractLoadedDocument | null> {
  try {
    const response = await fetch(url);
    if (!response.ok) {
      return null;
    }
    const bytes = new Uint8Array(await response.arrayBuffer());
    const pdfjs = await loadPdfjs();
    assignWorker(pdfjs);
    const document = await pdfjs.getDocument({
      data: bytes,
      wasmUrl: PDF_WASM_URL,
      useWasm: false,
    }).promise;
    if (!isPdfDocument(document)) {
      return null;
    }
    return {
      pageCount: document.numPages,
      async getPage(page) {
        try {
          const loaded = await document.getPage(page);
          return asPagePort(loaded);
        } catch {
          return null;
        }
      },
    };
  } catch {
    return null;
  }
}

async function loadPdfjs(): Promise<PdfjsModule> {
  const loaded: unknown = await import("pdfjs-dist/legacy/build/pdf.mjs");
  if (!isPdfjsModule(loaded)) {
    throw new Error("pdfjs");
  }
  return loaded;
}

function isPdfjsModule(value: unknown): value is PdfjsModule {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  return (
    "getDocument" in value &&
    typeof value.getDocument === "function" &&
    "GlobalWorkerOptions" in value
  );
}

function assignWorker(pdfjs: PdfjsModule): void {
  pdfjs.GlobalWorkerOptions.workerSrc = PDF_WORKER_SRC;
}

function isPdfDocument(value: unknown): value is {
  readonly numPages: number;
  getPage(page: number): Promise<unknown>;
} {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  return (
    "numPages" in value &&
    typeof value.numPages === "number" &&
    "getPage" in value &&
    typeof value.getPage === "function"
  );
}

function asPagePort(page: unknown): PdfPagePort | null {
  if (!isPageLike(page)) {
    return null;
  }
  return page;
}

function isPageLike(value: unknown): value is PdfPagePort {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  return (
    "getViewport" in value &&
    typeof value.getViewport === "function" &&
    "render" in value &&
    typeof value.render === "function" &&
    "getTextContent" in value &&
    typeof value.getTextContent === "function"
  );
}
