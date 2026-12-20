import { Buffer } from "node:buffer";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import {
  openAppStorage,
  readSliceMigrations,
  type AppStorage,
} from "@oi/platform-node";
import { expect, it } from "vitest";

import { createFileSecretStore } from "../../src/adapters/file-secret-store.js";
import {
  createSettingsAiHandlers,
  createSettingsEgressCore,
  createSettingsParseHandlers,
  settingsMigrationsDirectory,
} from "../../src/adapters/settings-main.js";
import { createSqliteAiServiceStore } from "../../src/adapters/sqlite-ai-service-store.js";
import { createSqliteEgressStore } from "../../src/adapters/sqlite-egress-store.js";
import { createGetAiServiceStatus } from "../../src/index.js";

const CLOCK = { nowMs: () => 1_700_000_000_000 };
const SECRET = "oitest_ai_service_key";

it("migrates, saves AI config, and reads it back without secrets", async () => {
  await withSettings(async (storage) => {
    expect(
      storage.query(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'set_egress_consents'",
      )?.name,
    ).toBe("set_egress_consents");
    const secrets = createFileSecretStore({
      file: storage.layout.secretsFile,
      cipher: xorCipher(),
    });
    const ai = createSettingsAiHandlers(storage, secrets);
    const saved = await ai.saveAiService({
      capability: "translation",
      vendorId: "vendor-a",
      format: "gemini-generate-content",
      baseUrl: "https://api.example.test/v1",
      modelId: "model-a",
      allowedHosts: ["api.example.test"],
      secret: SECRET,
    });
    expect(saved.ok).toBe(true);
    expect(JSON.stringify(saved)).not.toContain(SECRET);
    expect(JSON.stringify(saved)).not.toContain("credentialSlot");
    expect(await ai.getAiServiceStatus()).toEqual({
      ok: true,
      value: { multimodal: "unconfigured", translation: "configured" },
    });
    const row = createSqliteAiServiceStore(storage).readMetadata("translation");
    expect(row.ok && row.value?.format).toBe("gemini-generate-content");
    expect(JSON.stringify(row)).not.toContain(SECRET);
    expect(createSqliteEgressStore(storage).promptEnabled()).toEqual({
      ok: true,
      value: true,
    });
  });
});

it("keeps parse save compatible after the new migration", async () => {
  await withSettings(async (storage) => {
    const secrets = createFileSecretStore({
      file: storage.layout.secretsFile,
      cipher: xorCipher(),
    });
    const parse = createSettingsParseHandlers(storage, secrets);
    expect(
      await parse.saveParseService({
        vendorId: "vendor",
        format: "openai",
        baseUrl: "https://example.test",
        modelId: "model",
        allowedHosts: ["example.test"],
        secret: "oitest_parse_service_key",
      }),
    ).toEqual({ ok: true, value: { state: "configured" } });
    expect(await parse.getParseServiceStatus()).toEqual({
      ok: true,
      value: { state: "configured" },
    });
  });
});

it("persists grant records across store reads", async () => {
  await withSettings(async (storage) => {
    const secrets = createFileSecretStore({
      file: storage.layout.secretsFile,
      cipher: xorCipher(),
    });
    const ai = createSettingsAiHandlers(storage, secrets);
    await ai.saveAiService({
      capability: "multimodal",
      vendorId: "vendor-a",
      format: "openai-chat",
      baseUrl: "https://api.example.test/v1",
      modelId: "model-a",
      allowedHosts: ["api.example.test"],
      secret: SECRET,
    });
    const events: unknown[] = [];
    const egress = createSettingsEgressCore(storage, {
      consentRequired(payload) {
        events.push(payload);
      },
    });
    expect(
      await egress.check.check({
        vendorId: "vendor-a",
        capability: "multimodal",
        host: "api.example.test",
      }),
    ).toBe("ask");
    const requestId =
      events[0] !== undefined &&
      typeof events[0] === "object" &&
      events[0] !== null &&
      "requestId" in events[0] &&
      typeof events[0].requestId === "string"
        ? events[0].requestId
        : "";
    expect(egress.answer({ requestId, granted: true }).ok).toBe(true);
    const again = createSettingsEgressCore(storage, {
      consentRequired() {
        return;
      },
    });
    expect(
      await again.check.check({
        vendorId: "vendor-a",
        capability: "multimodal",
        host: "api.example.test",
      }),
    ).toBe("allow");
    expect(
      createGetAiServiceStatus({
        store: createSqliteAiServiceStore(storage),
        secrets,
      })({}),
    ).toEqual({
      ok: true,
      value: { multimodal: "configured", translation: "unconfigured" },
    });
  });
});

async function withSettings(
  run: (storage: AppStorage) => Promise<void> | void,
): Promise<void> {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-settings-ai-"));
  const opened = openAppStorage({
    dataRoot: root,
    clock: CLOCK,
    migrations: requiredMigrations(),
  });
  if (!opened.ok) {
    throw new Error(opened.error.code);
  }
  try {
    await run(opened.value);
  } finally {
    opened.value.close();
    rmSync(root, { recursive: true, force: true });
  }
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

function xorCipher() {
  return {
    available: () => true,
    seal(plain: string) {
      return Buffer.from(xorBytes(Buffer.from(plain, "utf8"))).toString(
        "base64",
      );
    },
    open(sealed: string) {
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
