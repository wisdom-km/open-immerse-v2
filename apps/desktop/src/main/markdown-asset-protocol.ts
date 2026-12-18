import { readFileSync, realpathSync } from "node:fs";
import path from "node:path";

import { schemeResponse } from "./scheme-response.js";
import { bodyForMethod } from "./static-file.js";

export type MarkdownAssetRecord = {
  readonly root: string;
  readonly filePath: string;
};

/** main 进程内部端口。不交给 renderer。 */
export type MarkdownAssetPort = (
  assetId: string,
) => MarkdownAssetRecord | undefined;

type ImageKind = "png" | "jpeg" | "gif" | "webp";

const KIND_BY_EXTENSION: Readonly<Record<string, ImageKind>> = {
  ".png": "png",
  ".jpg": "jpeg",
  ".jpeg": "jpeg",
  ".gif": "gif",
  ".webp": "webp",
};

const CONTENT_TYPE: Readonly<Record<ImageKind, string>> = {
  png: "image/png",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
};

const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] as const;
const JPEG_MAGIC = [0xff, 0xd8, 0xff] as const;
const GIF87_MAGIC = [0x47, 0x49, 0x46, 0x38, 0x37, 0x61] as const;
const GIF89_MAGIC = [0x47, 0x49, 0x46, 0x38, 0x39, 0x61] as const;
const RIFF_MAGIC = [0x52, 0x49, 0x46, 0x46] as const;
const WEBP_MAGIC = [0x57, 0x45, 0x42, 0x50] as const;

const PLAIN_TYPE = "text/plain; charset=utf-8";
const NOSNIFF = "nosniff";
const ALLOW_ORIGIN = "oi-app://app";

type LoadedImage = {
  readonly kind: ImageKind;
  readonly bytes: Uint8Array;
};

export function respondToMarkdownImage(
  method: string,
  record: MarkdownAssetRecord,
): Response {
  if (method !== "GET" && method !== "HEAD") {
    return emptyImageResponse(405);
  }
  const loaded = loadImage(record);
  if (loaded === undefined) {
    return emptyImageResponse(404);
  }
  return imageResponse(method, loaded);
}

function loadImage(record: MarkdownAssetRecord): LoadedImage | undefined {
  const rootReal = existingPath(record.root);
  const fileReal = existingPath(record.filePath);
  if (rootReal === null || fileReal === null) {
    return undefined;
  }
  if (!staysInside(rootReal, fileReal)) {
    return undefined;
  }
  const kind = agreedKind(record.filePath, fileReal);
  if (kind === undefined) {
    return undefined;
  }
  const bytes = readBytes(fileReal);
  if (bytes === undefined || !matchesMagic(kind, bytes)) {
    return undefined;
  }
  return { kind, bytes };
}

function existingPath(candidate: string): string | null {
  try {
    return realpathSync(candidate);
  } catch {
    return null;
  }
}

function staysInside(rootReal: string, fileReal: string): boolean {
  const relative = path.relative(rootReal, fileReal);
  if (relative.length === 0 || path.isAbsolute(relative)) {
    return false;
  }
  return relative.split(path.sep).every((part) => part !== "..");
}

function agreedKind(filePath: string, fileReal: string): ImageKind | undefined {
  const named = imageKind(filePath);
  if (named === undefined || named !== imageKind(fileReal)) {
    return undefined;
  }
  return named;
}

function imageKind(filePath: string): ImageKind | undefined {
  return KIND_BY_EXTENSION[path.extname(filePath).toLowerCase()];
}

function readBytes(filePath: string): Uint8Array | undefined {
  try {
    const data: unknown = readFileSync(filePath);
    if (!(data instanceof Uint8Array)) {
      return undefined;
    }
    return data;
  } catch {
    return undefined;
  }
}

function matchesMagic(kind: ImageKind, bytes: Uint8Array): boolean {
  switch (kind) {
    case "png":
      return startsWith(bytes, PNG_MAGIC);
    case "jpeg":
      return startsWith(bytes, JPEG_MAGIC);
    case "gif":
      return startsWith(bytes, GIF87_MAGIC) || startsWith(bytes, GIF89_MAGIC);
    case "webp":
      return hasWebp(bytes);
  }
}

function hasWebp(bytes: Uint8Array): boolean {
  return startsWith(bytes, RIFF_MAGIC) && startsAt(bytes, 8, WEBP_MAGIC);
}

function startsWith(bytes: Uint8Array, magic: readonly number[]): boolean {
  return startsAt(bytes, 0, magic);
}

function startsAt(
  bytes: Uint8Array,
  offset: number,
  magic: readonly number[],
): boolean {
  if (bytes.length < offset + magic.length) {
    return false;
  }
  return magic.every((byte, index) => bytes[offset + index] === byte);
}

function imageResponse(method: string, loaded: LoadedImage): Response {
  return schemeResponse(bodyForMethod(method, loaded.bytes), {
    status: 200,
    headers: imageHeaders(CONTENT_TYPE[loaded.kind]),
  }) as Response;
}

function emptyImageResponse(status: 404 | 405): Response {
  return schemeResponse(null, {
    status,
    headers: imageHeaders(PLAIN_TYPE),
  }) as Response;
}

function imageHeaders(contentType: string): Record<string, string> {
  return {
    "Content-Type": contentType,
    "X-Content-Type-Options": NOSNIFF,
    "Access-Control-Allow-Origin": ALLOW_ORIGIN,
  };
}
