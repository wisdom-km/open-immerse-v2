import type { Result } from "@oi/kernel";

import {
  mdFileFailure,
  type MdFileCode,
  type MdFileFailure,
} from "../domain/md-file-failure.js";
import { utf8ByteLength } from "../domain/vault-limits.js";
import type {
  MdFileReader,
  MdFileSnapshot,
  MdImageLocation,
} from "../application/ports/md-file-reader.js";
import type { MdReadSignal } from "../application/ports/md-read-signal.js";

export type FakeFileSpec = {
  readonly text: string;
  readonly fileId?: string;
  readonly error?: MdFileCode;
};

export type FakeImageSpec =
  | { readonly realPath: string }
  | { readonly error: MdFileCode };

export function createFakeMdFileReader(options?: {
  readonly files?: Readonly<Record<string, FakeFileSpec>>;
  readonly images?: Readonly<Record<string, FakeImageSpec>>;
}): MdFileReader & {
  readonly textReads: () => number;
  readonly imageResolves: () => number;
  readonly setText: (path: string, text: string) => void;
} {
  const files = new Map<string, FakeFileSpec>(
    Object.entries(options?.files ?? {}),
  );
  const images = new Map<string, FakeImageSpec>(
    Object.entries(options?.images ?? {}),
  );
  const counts = { text: 0, resolve: 0 };
  let issued = 0;
  return {
    textReads: () => counts.text,
    imageResolves: () => counts.resolve,
    setText(path, text) {
      const current = files.get(path);
      files.set(path, {
        text,
        ...(current?.fileId === undefined ? {} : { fileId: current.fileId }),
        ...(current?.error === undefined ? {} : { error: current.error }),
      });
    },
    readText(path, signal) {
      return readStored(
        files,
        counts,
        () => {
          issued += 1;
          return `file-${String(issued)}`;
        },
        path,
        signal,
      );
    },
    resolveImage(_root, relativePath, signal) {
      return resolveStored(images, counts, relativePath, signal);
    },
  };
}

function readStored(
  files: Map<string, FakeFileSpec>,
  counts: { text: number },
  nextId: () => string,
  path: string,
  signal: MdReadSignal,
): Promise<Result<MdFileSnapshot, MdFileFailure>> {
  if (signal.aborted) {
    return Promise.resolve({ ok: false, error: mdFileFailure("cancelled") });
  }
  counts.text += 1;
  const spec = files.get(path);
  if (spec === undefined) {
    return Promise.resolve({ ok: false, error: mdFileFailure("not_found") });
  }
  if (spec.error !== undefined) {
    return Promise.resolve({ ok: false, error: mdFileFailure(spec.error) });
  }
  const fileId = spec.fileId ?? nextId();
  if (spec.fileId === undefined) {
    files.set(path, { text: spec.text, fileId });
  }
  return Promise.resolve({
    ok: true as const,
    value: {
      fileId,
      root: parentDirectory(path),
      text: spec.text,
      byteLength: utf8ByteLength(spec.text),
    },
  });
}

function resolveStored(
  images: Map<string, FakeImageSpec>,
  counts: { resolve: number },
  relativePath: string,
  signal: MdReadSignal,
): Promise<Result<MdImageLocation, MdFileFailure>> {
  if (signal.aborted) {
    return Promise.resolve({ ok: false, error: mdFileFailure("cancelled") });
  }
  counts.resolve += 1;
  const spec = images.get(relativePath);
  if (spec === undefined) {
    return Promise.resolve({ ok: false, error: mdFileFailure("not_found") });
  }
  if ("error" in spec) {
    return Promise.resolve({ ok: false, error: mdFileFailure(spec.error) });
  }
  return Promise.resolve({
    ok: true as const,
    value: { realPath: spec.realPath },
  });
}

function parentDirectory(path: string): string {
  const normalized = path.replaceAll("\\", "/");
  const slash = normalized.lastIndexOf("/");
  if (slash <= 0) {
    return slash === 0 ? "/" : "";
  }
  return normalized.slice(0, slash);
}
