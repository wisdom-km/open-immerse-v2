import {
  createPdfExtractBridge,
  type PdfExtractBridge,
} from "./extract-bridge.js";
import { loadExtractPdf } from "./extract-pdf-session.js";

type ExtractBridgeApi = {
  subscribeExtractPage(listener: (payload: unknown) => void): () => void;
  submitPageExtract(payload: unknown): Promise<unknown>;
  registerPageImage(bytes: Uint8Array): Promise<string>;
  readPageImage(assetId: string): Uint8Array | undefined;
  dropPageImage(assetId: string): void;
  clearPageImages(): void;
};

type LibraryBindApi = {
  readonly oi: {
    readonly library: {
      bindReadingAsset(input: { readonly id: string }): Promise<
        | {
            readonly ok: true;
            readonly value: { readonly assetId: string };
          }
        | { readonly ok: false }
      >;
    };
  };
  readonly oiExtract: ExtractBridgeApi;
};

export function startExtractHost(): PdfExtractBridge | undefined {
  const api = readApi();
  if (api === undefined) {
    return undefined;
  }
  const bridge = createPdfExtractBridge({
    subscribeExtractPage: (listener) =>
      api.oiExtract.subscribeExtractPage(listener),
    submitPageExtract: (payload) => api.oiExtract.submitPageExtract(payload),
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

async function loadBoundDocument(api: LibraryBindApi, documentId: string) {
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

function readApi(): LibraryBindApi | undefined {
  const root = window as unknown as Partial<LibraryBindApi>;
  if (root.oi === undefined || root.oiExtract === undefined) {
    return undefined;
  }
  return root as LibraryBindApi;
}
