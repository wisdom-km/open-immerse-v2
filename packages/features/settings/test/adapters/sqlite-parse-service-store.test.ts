import { Buffer } from "node:buffer";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import {
  openAppStorage,
  readSliceMigrations,
  type AppStorage,
} from "@oi/platform-node";
import { expect, it } from "vitest";

import {
  createFileSecretStore,
  type SecretCipher,
} from "../../src/adapters/file-secret-store.js";
import { createSqliteParseServiceStore } from "../../src/adapters/sqlite-parse-service-store.js";
import {
  createSettingsParseHandlers,
  settingsMigrationsDirectory,
} from "../../src/adapters/settings-main.js";
import { createUnavailableSecretLookup } from "../../src/adapters/unavailable-secret-lookup.js";
import { createGetParseServiceStatus } from "../../src/index.js";
import type { ParseSecretLookup } from "../../src/application/ports/parse-secret-lookup.js";

const INSERT =
  "INSERT INTO set_providers (vendor_id, format, base_url, model_id, allowed_hosts, purpose, credential_slot) VALUES (?, ?, ?, ?, ?, ?, ?)";

const CLOCK = { nowMs: () => 1_700_000_000_000 };

async function withSettings(
  run: (storage: AppStorage) => Promise<void> | void,
  migrate = true,
): Promise<void> {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-settings-"));
  const storage = openSettings(root, migrate);
  try {
    await run(storage);
  } finally {
    storage.close();
    rmSync(root, { recursive: true, force: true });
  }
}

function openSettings(root: string, migrate: boolean): AppStorage {
  const opened = openAppStorage({
    dataRoot: root,
    clock: CLOCK,
    ...(migrate ? { migrations: requiredMigrations() } : {}),
  });
  if (!opened.ok) {
    throw new Error(opened.error.code);
  }
  return opened.value;
}

function requiredMigrations() {
  const migrations = readSliceMigrations(
    "settings",
    settingsMigrationsDirectory(),
  );
  if (!migrations.ok) {
    throw new Error(migrations.error.code);
  }
  return migrations.value;
}

function insert(
  storage: AppStorage,
  credentialSlot: string,
  allowedHosts = '["example.test"]',
  purpose = "parse",
): void {
  storage.execute(INSERT, [
    "vendor",
    "openai",
    "https://example.test",
    "model",
    allowedHosts,
    purpose,
    credentialSlot,
  ]);
}

function expectCorrupt(setup: (storage: AppStorage) => void): Promise<void> {
  return withSettings((storage) => {
    setup(storage);
    expect(read(storage)).toEqual({
      ok: false,
      error: { code: "storage_corrupt" },
    });
  });
}

function read(
  storage: AppStorage,
  secrets: ParseSecretLookup = createUnavailableSecretLookup(),
) {
  return createGetParseServiceStatus({
    store: createSqliteParseServiceStore(storage),
    secrets,
  })({});
}

it("returns unconfigured when no parse row exists and leaves app_schema at 1", () =>
  withSettings((storage) => {
    insert(storage, "slot-1", '["example.test"]', "chat");
    expect(storage.appSchema).toBe(1);
    expect(read(storage)).toEqual({
      ok: true,
      value: { state: "unconfigured" },
    });
    expect(existsSync(storage.layout.secretsFile)).toBe(false);
  }));

it("returns storage_corrupt when credential_slot is an empty string", () =>
  withSettings((storage) => {
    insert(storage, "");
    const calls: string[] = [];
    const result = read(storage, {
      lookup(slot) {
        calls.push(slot);
        return "usable";
      },
    });
    expect(result).toEqual({
      ok: false,
      error: { code: "storage_corrupt" },
    });
    expect(calls).toEqual([]);
  }));

it("returns storage_corrupt for a row that was read but is not valid", async () => {
  await expectCorrupt((storage) => {
    insert(storage, "slot-1", "{");
  });
  await expectCorrupt((storage) => {
    storage.execute(INSERT, [
      "",
      "openai",
      "https://example.test",
      "model",
      '["example.test"]',
      "parse",
      "slot-1",
    ]);
  });
});

it("returns storage_corrupt when a stored column is not text", () =>
  expectCorrupt((storage) => {
    storage.execute(INSERT, [
      "vendor",
      "openai",
      "https://example.test",
      new Uint8Array([1]),
      '["example.test"]',
      "parse",
      "slot-1",
    ]);
  }));

it("keeps one parse row and rejects a second", () =>
  withSettings((storage) => {
    insert(storage, "slot-1");
    expect(() => {
      insert(storage, "slot-2");
    }).toThrow();
    expect(read(storage)).toEqual({
      ok: false,
      error: { code: "secret_unavailable" },
    });
  }));

it("throws when set_providers is absent", () =>
  withSettings((storage) => {
    expect(() => {
      createSqliteParseServiceStore(storage).readMetadata();
    }).toThrow();
  }, false));

it("reports secret_unavailable when the row has no secret file", () =>
  withSettings(async (storage) => {
    insert(storage, "slot-1");
    const handlers = createSettingsParseHandlers(
      storage,
      createFileSecretStore({
        file: storage.layout.secretsFile,
        cipher: closedCipher(),
      }),
    );
    const body = await handlers.getParseCapabilities();
    expect(body).toEqual({
      ok: false,
      error: { code: "secret_unavailable", retryable: false },
    });
    expect(JSON.stringify(body)).not.toContain("slot-1");
    expect(JSON.stringify(body)).not.toContain("secretRef");
    expect(existsSync(storage.layout.secretsFile)).toBe(false);
  }));

it("saves ciphertext outside sqlite and then reports configured", () =>
  withSettings(async (storage) => {
    const secret = "oitest_parse_service_key";
    const handlers = createSettingsParseHandlers(
      storage,
      createFileSecretStore({
        file: storage.layout.secretsFile,
        cipher: xorCipher(),
      }),
    );
    const saved = await handlers.saveParseService({
      vendorId: "vendor",
      format: "openai",
      baseUrl: "https://example.test",
      modelId: "model",
      allowedHosts: ["example.test"],
      secret,
    });
    expect(saved).toEqual({ ok: true, value: { state: "configured" } });
    expect(await handlers.getParseServiceStatus()).toEqual({
      ok: true,
      value: { state: "configured" },
    });
    expect(
      readFileSync(storage.layout.databaseFile).includes(secretBytes(secret)),
    ).toBe(false);
    expect(
      readFileSync(storage.layout.secretsFile).includes(secretBytes(secret)),
    ).toBe(false);
    expect(JSON.stringify(saved)).not.toContain(secret);
  }));

function secretBytes(secret: string): Buffer {
  return Buffer.from(secret);
}

function closedCipher(): SecretCipher {
  return {
    available: () => false,
    seal: () => undefined,
    open: () => undefined,
  };
}

function xorCipher(): SecretCipher {
  return {
    available: () => true,
    seal(plain) {
      return Buffer.from(xorBytes(Buffer.from(plain, "utf8"))).toString(
        "base64",
      );
    },
    open(sealed) {
      return Buffer.from(xorBytes(Buffer.from(sealed, "base64"))).toString(
        "utf8",
      );
    },
  };
}

function xorBytes(bytes: Uint8Array): Uint8Array {
  const out = new Uint8Array(bytes.length);
  for (let index = 0; index < bytes.length; index += 1) {
    out[index] = (bytes[index] ?? 0) ^ 0xa5;
  }
  return out;
}
