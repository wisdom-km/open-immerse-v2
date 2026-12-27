import { BrowserWindow } from "electron";

export type ExtractEventTarget = {
  isDestroyed(): boolean;
  readonly webContents?: {
    isDestroyed?: () => boolean;
    isLoading?: () => boolean;
    isLoadingMainFrame?: () => boolean;
    send?: (channel: string, payload: unknown) => void;
    executeJavaScript?: (script: string) => Promise<unknown>;
  };
};

export type ExtractEvents = {
  readonly emitExtractPage: (payload: unknown) => void;
  readonly pullPageImage: (assetId: string) => Promise<Uint8Array | undefined>;
};

export type ExtractEventsOptions = {
  readonly listWindows?: () => readonly ExtractEventTarget[];
};

const extractChannel = "pdfExtract.onExtractPage";

export function createExtractEvents(
  options: ExtractEventsOptions = {},
): ExtractEvents {
  const listWindows = options.listWindows ?? liveWindows;
  return {
    emitExtractPage(payload) {
      for (const target of windowsOf(listWindows)) {
        sendTo(target, payload);
      }
    },
    pullPageImage(assetId) {
      return pullFromWindows(listWindows, assetId);
    },
  };
}

async function pullFromWindows(
  listWindows: () => readonly ExtractEventTarget[],
  assetId: string,
): Promise<Uint8Array | undefined> {
  for (const target of windowsOf(listWindows)) {
    const bytes = await pullFrom(target, assetId);
    if (bytes !== undefined) {
      return bytes;
    }
  }
  return undefined;
}

async function pullFrom(
  target: ExtractEventTarget,
  assetId: string,
): Promise<Uint8Array | undefined> {
  if (!windowReady(target)) {
    return undefined;
  }
  const run = target.webContents?.executeJavaScript;
  if (typeof run !== "function") {
    return undefined;
  }
  try {
    const value = await run.call(
      target.webContents,
      `window.oiExtract && window.oiExtract.readPageImage(${JSON.stringify(assetId)})`,
    );
    return asBytes(value);
  } catch {
    return undefined;
  }
}

function sendTo(target: ExtractEventTarget, payload: unknown): void {
  if (!windowReady(target)) {
    return;
  }
  const contents = target.webContents;
  const send = contents?.send;
  if (contents === undefined || typeof send !== "function") {
    return;
  }
  try {
    send.call(contents, extractChannel, payload);
  } catch {
    return;
  }
}

function windowsOf(
  listWindows: () => readonly ExtractEventTarget[],
): readonly ExtractEventTarget[] {
  try {
    return listWindows();
  } catch {
    return [];
  }
}

function liveWindows(): readonly ExtractEventTarget[] {
  try {
    return BrowserWindow.getAllWindows();
  } catch {
    return [];
  }
}

function windowReady(target: ExtractEventTarget): boolean {
  if (callFlag(() => target.isDestroyed())) {
    return false;
  }
  const contents = target.webContents;
  if (contents === undefined) {
    return false;
  }
  return (
    !callFlag(() => contents.isDestroyed?.() === true) &&
    !callFlag(() => contents.isLoading?.() === true) &&
    !callFlag(() => contents.isLoadingMainFrame?.() === true)
  );
}

function callFlag(check: () => boolean): boolean {
  try {
    return check();
  } catch {
    return true;
  }
}

function asBytes(value: unknown): Uint8Array | undefined {
  if (value instanceof Uint8Array) {
    return value.byteLength > 0 ? value : undefined;
  }
  if (value instanceof ArrayBuffer) {
    return value.byteLength > 0 ? new Uint8Array(value) : undefined;
  }
  if (Array.isArray(value) && value.every(isByte)) {
    return value.length > 0 ? Uint8Array.from(value) : undefined;
  }
  return undefined;
}

function isByte(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 0 &&
    value <= 255
  );
}
