import {
  createPdfExtractBridge,
  type PdfExtractBridge,
} from "./extract-bridge.js";
import { loadExtractPdf } from "./extract-pdf-session.js";

type PageImageApi = {
  registerPageImage(bytes: Uint8Array): Promise<string>;
  readPageImage(assetId: string): Uint8Array | undefined;
  dropPageImage(assetId: string): void;
  clearPageImages(): void;
};

type ExtractHostApi = {
  readonly oi: Window["oi"];
  readonly oiExtract: PageImageApi;
};

export function startExtractHost(): PdfExtractBridge | undefined {
  const api = readApi();
  if (api === undefined) {
    return undefined;
  }
  const bridge = createPdfExtractBridge({
    subscribeExtractPage: (listener) =>
      api.oi.pdfExtract.onExtractPage((payload) => {
        listener(payload);
      }),
    submitPageExtract: (payload) =>
      api.oi.pdfExtract.submitPageExtract(payload),
    loadDocument: (documentId) => loadBoundDocument(api, documentId),
    registerPageImage: (input) => api.oiExtract.registerPageImage(input.bytes),
    dropPageImage: (assetId) => {
      api.oiExtract.dropPageImage(assetId);
    },
    clearPageImages: () => {
      api.oiExtract.clearPageImages();
    },
    render: {
      dpi: 144,
      maxEdgePx: 2048,
      format: "png",
      canvasFactory: {
        create(width, height) {
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          return canvas;
        },
      },
    },
  });
  bindDispose(bridge);
  return bridge;
}

export function disposeExtractHost(bridge: PdfExtractBridge | undefined): void {
  if (bridge === undefined) {
    return;
  }
  try {
    bridge.dispose();
  } catch {
    return;
  }
}

async function loadBoundDocument(api: ExtractHostApi, documentId: string) {
  const bound = await api.oi.library.bindReadingAsset({ id: documentId });
  if (!bound.ok) {
    return null;
  }
  return loadExtractPdf(`oi-asset://asset/${bound.value.assetId}`);
}

function bindDispose(bridge: PdfExtractBridge): void {
  const stop = () => {
    disposeExtractHost(bridge);
  };
  window.addEventListener("beforeunload", stop);
}

function readApi(): ExtractHostApi | undefined {
  const root = window as unknown as Partial<ExtractHostApi>;
  if (
    root.oi === undefined ||
    root.oi.pdfExtract === undefined ||
    root.oiExtract === undefined
  ) {
    return undefined;
  }
  return root as ExtractHostApi;
}
