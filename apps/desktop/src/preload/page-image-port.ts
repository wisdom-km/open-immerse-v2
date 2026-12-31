import { ipcRenderer, type IpcRendererEvent } from "electron";

const portChannel = "pdfExtract.pageImagePort";
const readyType = "pdfExtract.pageImagePort.ready";

export function attachPageImagePort(): void {
  const state: {
    held: MessagePort | undefined;
    ready: boolean;
  } = { held: undefined, ready: false };
  ipcRenderer.on(portChannel, (event: IpcRendererEvent) => {
    const port = event.ports[0];
    if (port === undefined) {
      return;
    }
    state.held = port;
    deliver(state);
  });
  window.addEventListener("message", (event: MessageEvent<unknown>) => {
    if (event.source !== window || !isReady(event.data)) {
      return;
    }
    state.ready = true;
    deliver(state);
  });
}

function deliver(state: {
  held: MessagePort | undefined;
  ready: boolean;
}): void {
  if (!state.ready || state.held === undefined) {
    return;
  }
  const port = state.held;
  state.held = undefined;
  window.postMessage({ type: portChannel }, "*", [port]);
}

function isReady(value: unknown): boolean {
  return (
    typeof value === "object" &&
    value !== null &&
    "type" in value &&
    value.type === readyType
  );
}
