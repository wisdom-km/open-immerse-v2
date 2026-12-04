import { Buffer } from "node:buffer";
import {
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { expect, it } from "vitest";

import {
  createFileSecretStore,
  type SecretCipher,
} from "../../src/adapters/file-secret-store.js";

const SECRET = "oitest_parse_service_key";
const SLOT = "parse";

it("writes ciphertext and reports the slot usable", () => {
  withFile((file) => {
    const store = createFileSecretStore({ file, cipher: xorCipher() });
    expect(store.put(SLOT, SECRET)).toEqual({ ok: true, value: undefined });
    expect(store.lookup(SLOT)).toBe("usable");
    expect(store.lookup("other")).toBe("unavailable");
    const bytes = readFileSync(file);
    expect(bytes.includes(Buffer.from(SECRET))).toBe(false);
    expect(statSync(file).mode & 0o777).toBe(0o600);
  });
});

it("leaves a missing file missing when encryption is unavailable", () => {
  withFile((file) => {
    const store = createFileSecretStore({ file, cipher: closedCipher() });
    expect(store.lookup(SLOT)).toBe("unavailable");
    expect(store.put(SLOT, SECRET)).toEqual({
      ok: false,
      error: { code: "secret_unavailable" },
    });
    expect(exists(file)).toBe(false);
  });
});

it("does not replace an unknown document", () => {
  withFile((file) => {
    writeFileSync(file, Buffer.from('{"v":2,"slots":{}}'), { mode: 0o600 });
    const before = readFileSync(file);
    const store = createFileSecretStore({ file, cipher: xorCipher() });
    expect(store.lookup(SLOT)).toBe("unavailable");
    expect(store.put(SLOT, SECRET)).toEqual({
      ok: false,
      error: { code: "save_failed" },
    });
    expect(readFileSync(file)).toEqual(before);
  });
});

it("restores the previous file when the save is reverted", () => {
  withFile((file) => {
    const store = createFileSecretStore({ file, cipher: xorCipher() });
    expect(store.put(SLOT, SECRET)).toEqual({ ok: true, value: undefined });
    expect(store.put(SLOT, `${SECRET}_next`)).toEqual({
      ok: true,
      value: undefined,
    });
    store.revert(SLOT);
    expect(store.lookup(SLOT)).toBe("usable");
    const opened = xorCipher().open(sealed(file));
    expect(opened).toBe(SECRET);
  });
});

it("rejects an empty key and a slot name that is not a reference", () => {
  withFile((file) => {
    const store = createFileSecretStore({ file, cipher: xorCipher() });
    expect(store.put(SLOT, "")).toEqual({
      ok: false,
      error: { code: "save_failed" },
    });
    expect(store.put("../secret", SECRET)).toEqual({
      ok: false,
      error: { code: "save_failed" },
    });
    expect(exists(file)).toBe(false);
  });
});

function withFile(run: (file: string) => void): void {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-secret-"));
  try {
    run(path.join(root, "secrets.bin"));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

function xorCipher(): SecretCipher {
  return {
    available: () => true,
    seal(plain) {
      return Buffer.from(xor(Buffer.from(plain, "utf8"))).toString("base64");
    },
    open(sealedText) {
      return Buffer.from(xor(Buffer.from(sealedText, "base64"))).toString(
        "utf8",
      );
    },
  };
}

function closedCipher(): SecretCipher {
  return {
    available: () => false,
    seal: () => undefined,
    open: () => undefined,
  };
}

function xor(bytes: Uint8Array): Uint8Array {
  const out = new Uint8Array(bytes.length);
  for (let index = 0; index < bytes.length; index += 1) {
    out[index] = (bytes[index] ?? 0) ^ 0xa5;
  }
  return out;
}

function sealed(file: string): string {
  const parsed: unknown = JSON.parse(readFileSync(file, "utf8"));
  if (!isRecord(parsed) || !isRecord(parsed.slots)) {
    return "";
  }
  const value = parsed.slots[SLOT];
  return typeof value === "string" ? value : "";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function exists(file: string): boolean {
  try {
    statSync(file);
    return true;
  } catch {
    return false;
  }
}
