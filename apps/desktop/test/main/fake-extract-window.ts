const PNG = Uint8Array.from([137, 80, 78, 71, 13, 10]);

type PortLike = {
  postMessage(message: unknown): void;
  on?(event: "message", listener: (event: unknown) => void): void;
  addEventListener?(
    event: "message",
    listener: (event: { data: unknown }) => void,
  ): void;
  start?(): void;
};

export type FakeExtractWindow = {
  isDestroyed: () => boolean;
  webContents: {
    isDestroyed: () => boolean;
    isLoading: () => boolean;
    send: (channel: string, payload: unknown) => void;
    postMessage: (
      channel: string,
      message: unknown,
      transfer?: readonly unknown[],
    ) => void;
  };
  registeredAssetId: () => string | undefined;
  registerPageImage: () => Promise<string>;
};

export function createFakeExtractWindow(input: {
  readonly onExtract?: (payload: {
    requestId: string;
    documentId: string;
    page: number;
  }) => void;
  readonly onSend?: (channel: string, payload: unknown) => void;
}): FakeExtractWindow {
  const state: {
    port: PortLike | undefined;
    assetId: string | undefined;
    pending: Map<string, (assetId: string) => void>;
    n: number;
  } = {
    port: undefined,
    assetId: undefined,
    pending: new Map(),
    n: 0,
  };
  return {
    isDestroyed: () => false,
    registeredAssetId: () => state.assetId,
    registerPageImage: () => register(state),
    webContents: {
      isDestroyed: () => false,
      isLoading: () => false,
      send(channel, payload) {
        input.onSend?.(channel, payload);
        if (
          channel === "pdfExtract.onExtractPage" &&
          isExtractRequest(payload)
        ) {
          input.onExtract?.(payload);
        }
      },
      postMessage(_channel, _message, transfer) {
        const port = asPort(transfer?.[0]);
        if (port === undefined) {
          return;
        }
        bindPort(state, port);
      },
    },
  };
}

function bindPort(
  state: {
    port: PortLike | undefined;
    pending: Map<string, (assetId: string) => void>;
  },
  port: PortLike,
): void {
  state.port = port;
  const onData = (data: unknown): void => {
    if (!isRecord(data) || data.op !== "registered") {
      return;
    }
    if (typeof data.id !== "string" || typeof data.assetId !== "string") {
      return;
    }
    const waiter = state.pending.get(data.id);
    state.pending.delete(data.id);
    waiter?.(data.assetId);
  };
  if (typeof port.addEventListener === "function") {
    port.addEventListener("message", (event) => {
      onData(event.data);
    });
  } else {
    port.on?.("message", (event) => {
      onData(isRecord(event) && "data" in event ? event.data : event);
    });
  }
  port.start?.();
}

function register(state: {
  port: PortLike | undefined;
  assetId: string | undefined;
  pending: Map<string, (assetId: string) => void>;
  n: number;
}): Promise<string> {
  const port = state.port;
  if (port === undefined) {
    return Promise.reject(new Error("page image port missing"));
  }
  state.n += 1;
  const id = `test-${String(state.n)}`;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error("page image register timeout"));
    }, 1000);
    state.pending.set(id, (assetId) => {
      clearTimeout(timer);
      state.assetId = assetId;
      resolve(assetId);
    });
    port.postMessage({ op: "register", id, bytes: PNG });
  });
}

function asPort(value: unknown): PortLike | undefined {
  if (typeof value !== "object" || value === null) {
    return undefined;
  }
  if (!("postMessage" in value) || typeof value.postMessage !== "function") {
    return undefined;
  }
  return value as PortLike;
}

function isExtractRequest(
  payload: unknown,
): payload is { requestId: string; documentId: string; page: number } {
  return (
    typeof payload === "object" &&
    payload !== null &&
    "requestId" in payload &&
    "documentId" in payload &&
    "page" in payload &&
    typeof payload.requestId === "string" &&
    typeof payload.documentId === "string" &&
    typeof payload.page === "number"
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
