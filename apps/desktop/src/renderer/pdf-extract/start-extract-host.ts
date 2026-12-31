import {
  createPdfExtractBridge,
  type PdfExtractBridge,
  type PdfExtractSubmitRequest,
} from "./extract-bridge.js";
import { loadExtractPdf } from "./extract-pdf-session.js";
import {
  createPageImageClient,
  waitForPageImagePort,
  type PageImageClient,
} from "./page-image-client.js";

type PdfExtractApi = {
  onExtractPage(
    listener: (payload: {
      readonly documentId: string;
      readonly page: number;
      readonly requestId: string;
    }) => void,
  ): () => void;
  submitPageExtract(payload: PdfExtractSubmitRequest): Promise<unknown>;
};

type ExtractHostApi = {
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
    readonly pdfExtract: PdfExtractApi;
  };
};

export async function startExtractHost(): Promise<
  PdfExtractBridge | undefined
> {
  const api = readApi();
  if (api === undefined) {
    return undefined;
  }
  const images = createPageImageClient(await waitForPageImagePort());
  const bridge = createPdfExtractBridge({
    subscribeExtractPage: (listener) =>
      api.oi.pdfExtract.onExtractPage((payload) => {
        listener(payload);
      }),
    submitPageExtract: (payload) =>
      api.oi.pdfExtract.submitPageExtract(payload),
    loadDocument: (documentId) => loadBoundDocument(api, documentId),
    registerPageImage: (input) => images.register(input.bytes),
    dropPageImage: (assetId) => {
      images.drop(assetId);
    },
    clearPageImages: () => {
      images.clear();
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
  bindDispose(bridge, images);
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

function bindDispose(bridge: PdfExtractBridge, images: PageImageClient): void {
  const stop = () => {
    disposeExtractHost(bridge);
    images.close();
  };
  window.addEventListener("beforeunload", stop);
}

function readApi(): ExtractHostApi | undefined {
  const root = window as unknown as {
    readonly oi?: {
      readonly library: ExtractHostApi["oi"]["library"];
      readonly pdfExtract?: PdfExtractApi;
    };
  };
  if (root.oi === undefined || root.oi.pdfExtract === undefined) {
    return undefined;
  }
  return {
    oi: {
      library: root.oi.library,
      pdfExtract: root.oi.pdfExtract,
    },
  };
}
