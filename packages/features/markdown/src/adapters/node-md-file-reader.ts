import { open, realpath, stat, type FileHandle } from "node:fs/promises";
import path from "node:path";

import {
  mdFileFailure,
  type MdFileFailure,
} from "../domain/md-file-failure.js";
import { sealFileId } from "../domain/md-file-kind.js";
import { classifySingleFileImage } from "../domain/single-file-root-policy.js";
import type { MdFileReader } from "../application/ports/md-file-reader.js";
import type { MdReadSignal } from "../application/ports/md-read-signal.js";

export type NodeMdFileReaderOptions = {
  readonly maxBytes: number;
  readonly hardMaxBytes?: number;
};

/** 阈值由调用方传入。这里不写待定标的默认上限。 */
export function createNodeMdFileReader(
  options: NodeMdFileReaderOptions,
): MdFileReader {
  return {
    readText(filePath, signal) {
      return readText(options.maxBytes, options.hardMaxBytes, filePath, signal);
    },
    resolveImage(root, relativePath, signal) {
      return resolveImage(root, relativePath, signal);
    },
  };
}

type Outcome<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: MdFileFailure };

async function readText(
  maxBytes: number,
  hardMaxBytes: number | undefined,
  filePath: string,
  signal: MdReadSignal,
): ReturnType<MdFileReader["readText"]> {
  if (isAborted(signal)) {
    return cancelled();
  }
  const absolutePath = path.resolve(filePath);
  const sized = await fileSize(absolutePath);
  if (!sized.ok) {
    return sized;
  }
  if (overHardLimit(sized.value, hardMaxBytes)) {
    return { ok: false, error: mdFileFailure("too_large") };
  }
  const limit = byteLimit(maxBytes);
  const cut = sized.value > limit;
  const length = cut ? limit : sized.value;
  const bytes = await readPrefix(absolutePath, length);
  if (isFailure(bytes)) {
    return { ok: false, error: bytes };
  }
  if (isAborted(signal)) {
    return cancelled();
  }
  const text = decodeUtf8(bytes, cut);
  if (text === null) {
    return { ok: false, error: mdFileFailure("decode_failed") };
  }
  return {
    ok: true,
    value: {
      fileId: sealFileId(absolutePath, absolutePath),
      root: await parentRoot(absolutePath),
      text,
      byteLength: sized.value,
    },
  };
}

async function resolveImage(
  root: string,
  relativePath: string,
  signal: MdReadSignal,
): ReturnType<MdFileReader["resolveImage"]> {
  if (isAborted(signal)) {
    return cancelled();
  }
  const lexical = classifySingleFileImage({ root, destination: relativePath });
  if (lexical.status !== "inside") {
    return { ok: false, error: mdFileFailure("outside_vault") };
  }
  let realPath: string;
  try {
    realPath = await realpath(path.resolve(root, lexical.relativePath));
  } catch (error) {
    return { ok: false, error: ioFailure(error) };
  }
  if (isAborted(signal)) {
    return cancelled();
  }
  const verified = classifySingleFileImage({
    root,
    destination: lexical.relativePath,
    realPath,
  });
  if (verified.status !== "inside") {
    return { ok: false, error: mdFileFailure("outside_vault") };
  }
  return { ok: true, value: { realPath } };
}

async function fileSize(filePath: string): Promise<Outcome<number>> {
  try {
    const info = await stat(filePath);
    if (!info.isFile()) {
      return { ok: false, error: mdFileFailure("not_found") };
    }
    return { ok: true, value: info.size };
  } catch (error) {
    return { ok: false, error: ioFailure(error) };
  }
}

async function readPrefix(
  filePath: string,
  length: number,
): Promise<Uint8Array | MdFileFailure> {
  let handle: FileHandle;
  try {
    handle = await open(filePath, "r");
  } catch (error) {
    return ioFailure(error);
  }
  try {
    const buffer = new Uint8Array(length);
    if (length === 0) {
      return buffer;
    }
    const result = await handle.read(buffer, 0, length, 0);
    return buffer.subarray(0, result.bytesRead);
  } catch (error) {
    return ioFailure(error);
  } finally {
    await closeQuietly(handle);
  }
}

function decodeUtf8(bytes: Uint8Array, cut: boolean): string | null {
  const view = cut ? trimPartialUtf8(bytes) : bytes;
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(view);
  } catch {
    return null;
  }
}

function trimPartialUtf8(bytes: Uint8Array): Uint8Array {
  let end = bytes.length;
  while (end > 0 && isContinuation(bytes[end - 1])) {
    end -= 1;
  }
  const lead = bytes[end - 1];
  if (lead === undefined) {
    return bytes.subarray(0, 0);
  }
  const needed = sequenceLength(lead);
  const have = bytes.length - end + 1;
  if (needed === 0 || have < needed) {
    return bytes.subarray(0, end - 1);
  }
  return bytes;
}

function isContinuation(byte: number | undefined): boolean {
  return byte !== undefined && (byte & 0b1100_0000) === 0b1000_0000;
}

function sequenceLength(lead: number): number {
  if (lead <= 0x7f) {
    return 1;
  }
  if ((lead & 0b1110_0000) === 0b1100_0000) {
    return 2;
  }
  if ((lead & 0b1111_0000) === 0b1110_0000) {
    return 3;
  }
  if ((lead & 0b1111_1000) === 0b1111_0000) {
    return 4;
  }
  return 0;
}

async function parentRoot(filePath: string): Promise<string> {
  const parent = path.dirname(filePath);
  try {
    return await realpath(parent);
  } catch {
    return parent;
  }
}

function byteLimit(maxBytes: number): number {
  if (!Number.isFinite(maxBytes) || maxBytes <= 0) {
    return 0;
  }
  return Math.floor(maxBytes);
}

function overHardLimit(
  size: number,
  hardMaxBytes: number | undefined,
): boolean {
  if (hardMaxBytes === undefined) {
    return false;
  }
  if (!Number.isFinite(hardMaxBytes) || hardMaxBytes <= 0) {
    return size > 0;
  }
  return size > Math.floor(hardMaxBytes);
}

function isFailure(value: Uint8Array | MdFileFailure): value is MdFileFailure {
  return !(value instanceof Uint8Array);
}

function cancelled(): Outcome<never> {
  return { ok: false, error: mdFileFailure("cancelled") };
}

function isAborted(signal: MdReadSignal): boolean {
  return signal.aborted;
}

function ioFailure(error: unknown): MdFileFailure {
  const code = errno(error);
  if (code === "EACCES" || code === "EPERM") {
    return mdFileFailure("permission_denied");
  }
  return mdFileFailure("not_found");
}

function errno(error: unknown): string {
  if (typeof error !== "object" || error === null || !("code" in error)) {
    return "";
  }
  const code = error.code;
  return typeof code === "string" ? code : "";
}

async function closeQuietly(handle: FileHandle): Promise<void> {
  try {
    await handle.close();
  } catch {
    return;
  }
}
