import { Buffer } from "node:buffer";
import { randomBytes } from "node:crypto";
import { readFileSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import path from "node:path";

import type { ParseSecretStore } from "../application/ports/parse-secret-store.js";
import type { ParseSecretAnswer } from "../domain/parse-record.js";
import { saveParseFailure } from "../domain/save-parse-failure.js";

type PutResult = ReturnType<ParseSecretStore["put"]>;

const SLOT = /^[A-Za-z0-9_-]{1,80}$/;

export type SecretCipher = {
  available(): boolean;
  seal(plain: string): string | undefined;
  open(sealed: string): string | undefined;
};

type SecretDocument = {
  readonly v: 1;
  readonly slots: Readonly<Record<string, string>>;
};

type SecretMemory = {
  prior: Uint8Array | null | undefined;
};

export function createFileSecretStore(options: {
  readonly file: string;
  readonly cipher: SecretCipher;
}): ParseSecretStore {
  const memory: SecretMemory = { prior: undefined };
  return {
    lookup(slot) {
      return lookupSlot(options, slot);
    },
    put(slot, secret) {
      return putSlot(options, memory, slot, secret);
    },
    revert(slot) {
      revertFile(options.file, memory, slot);
    },
  };
}

function lookupSlot(
  options: { readonly file: string; readonly cipher: SecretCipher },
  slot: string,
): ParseSecretAnswer {
  const sealed = sealedSlot(options.file, slot);
  if (sealed === undefined) {
    return "unavailable";
  }
  const plain = openSealed(options.cipher, sealed);
  return plain === undefined ? "unavailable" : "usable";
}

function putSlot(
  options: { readonly file: string; readonly cipher: SecretCipher },
  memory: SecretMemory,
  slot: string,
  secret: string,
): PutResult {
  const rejected = rejectSecret(slot, secret, options.cipher);
  if (rejected !== undefined) {
    return rejected;
  }
  const current = readBytes(options.file);
  const document = documentForPut(current);
  const sealed =
    current === undefined ? undefined : sealPlain(options.cipher, secret);
  if (current === undefined || document === undefined || sealed === undefined) {
    return putFailure(current, document);
  }
  const next = { v: 1 as const, slots: { ...document.slots, [slot]: sealed } };
  if (!writeAtomic(options.file, encodeDocument(next))) {
    return { ok: false, error: saveParseFailure("save_failed") };
  }
  memory.prior = current;
  return { ok: true, value: undefined };
}

function putFailure(
  current: Uint8Array | null | undefined,
  document: SecretDocument | undefined,
): PutResult {
  if (current !== undefined && document !== undefined) {
    return { ok: false, error: saveParseFailure("secret_unavailable") };
  }
  return { ok: false, error: saveParseFailure("save_failed") };
}

function rejectSecret(
  slot: string,
  secret: string,
  cipher: SecretCipher,
): PutResult | undefined {
  if (!SLOT.test(slot) || secret.length === 0) {
    return { ok: false, error: saveParseFailure("save_failed") };
  }
  if (!cipherAvailable(cipher)) {
    return { ok: false, error: saveParseFailure("secret_unavailable") };
  }
  return undefined;
}

function documentForPut(
  current: Uint8Array | null | undefined,
): SecretDocument | undefined {
  if (current === undefined) {
    return undefined;
  }
  if (current === null) {
    return { v: 1, slots: {} };
  }
  return parseDocument(current);
}

function revertFile(file: string, memory: SecretMemory, slot: string): void {
  if (slot.length === 0 || memory.prior === undefined) {
    return;
  }
  const prior = memory.prior;
  memory.prior = undefined;
  if (prior === null) {
    removeFile(file);
    return;
  }
  writeAtomic(file, prior);
}

function sealedSlot(file: string, slot: string): string | undefined {
  const current = readBytes(file);
  if (current === null || current === undefined) {
    return undefined;
  }
  const document = parseDocument(current);
  return document?.slots[slot];
}

function readBytes(file: string): Uint8Array | null | undefined {
  try {
    return readFileSync(file);
  } catch (error) {
    return isMissing(error) ? null : undefined;
  }
}

function parseDocument(bytes: Uint8Array): SecretDocument | undefined {
  const value = parseJson(bytes);
  if (!isRecord(value) || value.v !== 1) {
    return undefined;
  }
  return slotsOf(value.slots);
}

function slotsOf(value: unknown): SecretDocument | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  const slots: Record<string, string> = {};
  for (const key of Object.keys(value)) {
    const sealed = value[key];
    if (!SLOT.test(key) || typeof sealed !== "string" || sealed.length === 0) {
      return undefined;
    }
    slots[key] = sealed;
  }
  return { v: 1, slots };
}

function parseJson(bytes: Uint8Array): unknown {
  try {
    return JSON.parse(Buffer.from(bytes).toString("utf8"));
  } catch {
    return undefined;
  }
}

function encodeDocument(document: SecretDocument): Uint8Array {
  return Buffer.from(JSON.stringify(document), "utf8");
}

function writeAtomic(file: string, bytes: Uint8Array): boolean {
  const temp = path.join(
    path.dirname(file),
    `.${randomBytes(8).toString("hex")}.tmp`,
  );
  try {
    writeFileSync(temp, bytes, { mode: 0o600 });
    renameSync(temp, file);
    return true;
  } catch {
    removeFile(temp);
    return false;
  }
}

function removeFile(file: string): void {
  try {
    unlinkSync(file);
  } catch {
    return;
  }
}

function cipherAvailable(cipher: SecretCipher): boolean {
  try {
    return cipher.available();
  } catch {
    return false;
  }
}

function sealPlain(cipher: SecretCipher, secret: string): string | undefined {
  try {
    const sealed = cipher.seal(secret);
    return sealed !== undefined && sealed.length > 0 ? sealed : undefined;
  } catch {
    return undefined;
  }
}

function openSealed(cipher: SecretCipher, sealed: string): string | undefined {
  try {
    const plain = cipher.open(sealed);
    return plain !== undefined && plain.length > 0 ? plain : undefined;
  } catch {
    return undefined;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isMissing(error: unknown): boolean {
  return isRecord(error) && error.code === "ENOENT";
}
