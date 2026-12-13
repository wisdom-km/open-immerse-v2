import { randomBytes } from "node:crypto";
import { realpath } from "node:fs/promises";

import {
  mdFileFailure,
  type MdFileFailure,
} from "../domain/md-file-failure.js";
import { classifySingleFileImage } from "../domain/single-file-root-policy.js";
import type {
  AssetRegisterInput,
  AssetRegistrar,
} from "../application/ports/asset-registrar.js";
import type { MdReadSignal } from "../application/ports/md-read-signal.js";

export function createSingleFileAssetRegistrar(): AssetRegistrar & {
  readonly ids: () => readonly string[];
} {
  const byPath = new Map<string, string>();
  return {
    register(input, signal) {
      return register(byPath, input, signal);
    },
    ids() {
      return [...byPath.values()];
    },
  };
}

type Outcome<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: MdFileFailure };

async function register(
  byPath: Map<string, string>,
  input: AssetRegisterInput,
  signal: MdReadSignal,
): ReturnType<AssetRegistrar["register"]> {
  if (isAborted(signal)) {
    return { ok: false, error: mdFileFailure("cancelled") };
  }
  if (!insideRoot(input.root, input.realPath)) {
    return { ok: false, error: mdFileFailure("outside_vault") };
  }
  const resolved = await resolveInside(input);
  if (!resolved.ok) {
    return resolved;
  }
  if (isAborted(signal)) {
    return { ok: false, error: mdFileFailure("cancelled") };
  }
  return { ok: true, value: { assetId: assetIdFor(byPath, resolved.value) } };
}

async function resolveInside(
  input: AssetRegisterInput,
): Promise<Outcome<string>> {
  try {
    const root = await realpath(input.root);
    const realPath = await realpath(input.realPath);
    if (!insideRoot(root, realPath)) {
      return { ok: false, error: mdFileFailure("outside_vault") };
    }
    return { ok: true, value: realPath };
  } catch (error) {
    return { ok: false, error: ioFailure(error) };
  }
}

function isAborted(signal: MdReadSignal): boolean {
  return signal.aborted;
}

function insideRoot(root: string, realPath: string): boolean {
  return (
    classifySingleFileImage({
      root,
      destination: "image",
      realPath,
    }).status === "inside"
  );
}

function assetIdFor(byPath: Map<string, string>, realPath: string): string {
  const existing = byPath.get(realPath);
  if (existing !== undefined) {
    return existing;
  }
  const assetId = `a${randomBytes(16).toString("hex")}`;
  byPath.set(realPath, assetId);
  return assetId;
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
