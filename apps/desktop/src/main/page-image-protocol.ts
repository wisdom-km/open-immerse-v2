export const pageImagePortChannel = "pdfExtract.pageImagePort";

export type PageImagePort = {
  postMessage(message: unknown): void;
  onMessage(listener: (data: unknown) => void): void;
  start(): void;
  close(): void;
};

export type PageImageChannel = {
  readonly main: PageImagePort;
  readonly renderer: unknown;
};

export type PageImageRegisterRequest = {
  readonly op: "register";
  readonly id: string;
  readonly bytes: Uint8Array;
};

export type PageImageDropRequest = {
  readonly op: "drop";
  readonly assetId: string;
};

export type PageImageClearRequest = {
  readonly op: "clear";
};

export type PageImageRequest =
  | PageImageRegisterRequest
  | PageImageDropRequest
  | PageImageClearRequest;

export function readPageImageRequest(value: unknown): PageImageRequest | null {
  if (!isRecord(value) || typeof value.op !== "string") {
    return null;
  }
  if (value.op === "clear") {
    return { op: "clear" };
  }
  if (value.op === "drop") {
    return readDrop(value);
  }
  if (value.op === "register") {
    return readRegister(value);
  }
  return null;
}

export function asPageImageBytes(value: unknown): Uint8Array | undefined {
  if (value instanceof Uint8Array) {
    return value.byteLength > 0 ? value : undefined;
  }
  if (value instanceof ArrayBuffer) {
    return value.byteLength > 0 ? new Uint8Array(value) : undefined;
  }
  if (ArrayBuffer.isView(value)) {
    const bytes = new Uint8Array(
      value.buffer,
      value.byteOffset,
      value.byteLength,
    );
    return bytes.byteLength > 0 ? bytes : undefined;
  }
  return undefined;
}

function readDrop(value: Record<string, unknown>): PageImageDropRequest | null {
  return typeof value.assetId === "string" && value.assetId.length > 0
    ? { op: "drop", assetId: value.assetId }
    : null;
}

function readRegister(
  value: Record<string, unknown>,
): PageImageRegisterRequest | null {
  if (typeof value.id !== "string" || value.id.length < 1) {
    return null;
  }
  const bytes = asPageImageBytes(value.bytes);
  if (bytes === undefined) {
    return null;
  }
  return { op: "register", id: value.id, bytes };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
