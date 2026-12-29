const portChannel = "pdfExtract.pageImagePort";
const readyType = "pdfExtract.pageImagePort.ready";

export type PageImageClient = {
  readonly register: (bytes: Uint8Array) => Promise<string>;
  readonly drop: (assetId: string) => void;
  readonly clear: () => void;
  readonly close: () => void;
};

export function waitForPageImagePort(): Promise<MessagePort> {
  return new Promise((resolve) => {
    const onMessage = (event: MessageEvent<unknown>): void => {
      if (!isPortMessage(event.data)) {
        return;
      }
      const port = event.ports[0];
      if (port === undefined) {
        return;
      }
      window.removeEventListener("message", onMessage);
      resolve(port);
    };
    window.addEventListener("message", onMessage);
    window.postMessage({ type: readyType }, "*");
  });
}

export function createPageImageClient(port: MessagePort): PageImageClient {
  const pending = new Map<
    string,
    {
      readonly resolve: (assetId: string) => void;
      readonly reject: (error: Error) => void;
    }
  >();
  const state = { n: 0, closed: false };
  port.addEventListener("message", (event: MessageEvent<unknown>) => {
    settle(pending, event.data);
  });
  port.start();
  return {
    register(bytes) {
      if (state.closed) {
        return Promise.reject(new Error("page image port closed"));
      }
      state.n += 1;
      const id = `reg-${String(state.n)}`;
      return new Promise((resolve, reject) => {
        pending.set(id, { resolve, reject });
        port.postMessage({ op: "register", id, bytes });
      });
    },
    drop(assetId) {
      if (!state.closed) {
        port.postMessage({ op: "drop", assetId });
      }
    },
    clear() {
      if (!state.closed) {
        port.postMessage({ op: "clear" });
      }
    },
    close() {
      state.closed = true;
      for (const waiter of pending.values()) {
        waiter.reject(new Error("page image port closed"));
      }
      pending.clear();
      port.close();
    },
  };
}

function settle(
  pending: Map<
    string,
    {
      readonly resolve: (assetId: string) => void;
      readonly reject: (error: Error) => void;
    }
  >,
  data: unknown,
): void {
  if (!isRecord(data) || typeof data.id !== "string") {
    return;
  }
  const waiter = pending.get(data.id);
  if (waiter === undefined) {
    return;
  }
  pending.delete(data.id);
  if (data.op === "registered" && typeof data.assetId === "string") {
    waiter.resolve(data.assetId);
    return;
  }
  waiter.reject(new Error("page image register failed"));
}

function isPortMessage(value: unknown): boolean {
  return (
    typeof value === "object" &&
    value !== null &&
    "type" in value &&
    value.type === portChannel
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
