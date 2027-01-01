import { Buffer } from "node:buffer";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { createLibraryMain } from "@oi/feature-library/main";
import { settingsMigrationsDirectory } from "@oi/feature-settings/main";
import { readSliceMigrations } from "@oi/platform-node";
import { afterEach, expect, it, vi } from "vitest";

import type { IpcCommandContext } from "../../src/main/ipc/ipc-router.js";
import { createSettingsEgressHost } from "../../src/main/settings-egress-host.js";
import { settingsAiCommandHandlers } from "../../src/main/settings-ai-wiring.js";
import { settingsCommandHandlers } from "../../src/main/settings-wiring.js";
import { desktopAiSettingsClient } from "../../src/renderer/settings-client.js";

vi.mock("electron", () => {
  return {
    safeStorage: {
      isEncryptionAvailable() {
        return true;
      },
      encryptString(plain: string) {
        return Buffer.from(plain, "utf8");
      },
      decryptString(buffer: Uint8Array) {
        return Buffer.from(buffer).toString("utf8");
      },
    },
  };
});

const context: IpcCommandContext = {
  requestId: "term-extraction-status",
  senderWebContentsId: 0,
};

afterEach(() => {
  Reflect.deleteProperty(globalThis, "window");
});

it("reads term-extraction configured from set_providers without egress consent", async () => {
  await withSettings(async ({ ai, settings, host, storage }) => {
    installWindow(ai, settings);
    const client = desktopAiSettingsClient();
    expect(await client.readStatus()).toEqual({
      ok: true,
      value: {
        multimodal: "unconfigured",
        translation: "unconfigured",
        termExtraction: "unconfigured",
      },
    });
    expect(
      await ai.get("settings.saveAiService")?.(termDraft(), context),
    ).toMatchObject({
      ok: true,
      value: { capability: "term-extraction", vendorId: "acme" },
    });
    expect(
      storage.query("SELECT purpose FROM set_providers WHERE purpose = ?", [
        "term-extraction",
      ]),
    ).toMatchObject({ purpose: "term-extraction" });
    expect(await client.readStatus()).toEqual({
      ok: true,
      value: {
        multimodal: "unconfigured",
        translation: "unconfigured",
        termExtraction: "configured",
      },
    });
    expect(
      await settings.get("settings.listEgressDestinations")?.({}, context),
    ).toEqual({ ok: true, value: [] });
    await grantAlways(host, settings);
    expect(
      await settings.get("settings.withdrawEgressConsent")?.(
        { vendorId: "acme" },
        context,
      ),
    ).toMatchObject({ ok: true });
    expect(await client.readStatus()).toEqual({
      ok: true,
      value: {
        multimodal: "unconfigured",
        translation: "unconfigured",
        termExtraction: "configured",
      },
    });
    expect(
      storage.query("SELECT purpose FROM set_providers WHERE purpose = ?", [
        "term-extraction",
      ]),
    ).toMatchObject({ purpose: "term-extraction" });
  });
});

function installWindow(
  ai: ReturnType<typeof settingsAiCommandHandlers>,
  settings: ReturnType<typeof settingsCommandHandlers>,
): void {
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: {
      oi: {
        settings: {
          getAiServiceStatus: (input: Record<string, never>) =>
            ai.get("settings.getAiServiceStatus")?.(input, context),
          saveAiService: (draft: unknown) =>
            ai.get("settings.saveAiService")?.(draft, context),
          listEgressDestinations: () =>
            settings.get("settings.listEgressDestinations")?.({}, context),
        },
      },
    },
  });
}

async function grantAlways(
  host: ReturnType<typeof createSettingsEgressHost>,
  settings: ReturnType<typeof settingsCommandHandlers>,
): Promise<void> {
  const notices: string[] = [];
  host.subscribeConsentRequired((payload) => {
    notices.push(payload.requestId);
  });
  expect(
    await host.check({
      vendorId: "acme",
      capability: "term-extraction",
      host: "example.test",
    }),
  ).toBe("ask");
  expect(
    await settings.get("settings.answerEgressConsent")?.(
      { requestId: notices[0] ?? "", granted: true },
      context,
    ),
  ).toMatchObject({ ok: true });
}

function termDraft(): Record<string, unknown> {
  return {
    capability: "term-extraction",
    vendorId: "acme",
    format: "openai-chat",
    baseUrl: "https://example.test",
    modelId: "vision",
    allowedHosts: ["example.test"],
    secret: "oitest_ai_service_key",
  };
}

async function withSettings(
  work: (input: {
    readonly ai: ReturnType<typeof settingsAiCommandHandlers>;
    readonly settings: ReturnType<typeof settingsCommandHandlers>;
    readonly host: ReturnType<typeof createSettingsEgressHost>;
    readonly storage: NonNullable<
      ReturnType<typeof createLibraryMain>["storage"]
    >;
  }) => Promise<void>,
): Promise<void> {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-term-status-"));
  const migrations = readSliceMigrations(
    "settings",
    settingsMigrationsDirectory(),
  );
  const main = createLibraryMain({
    dataRoot: path.join(root, "data"),
    clock: { nowMs: () => Date.now() },
    pickPdf: {
      pick() {
        return { kind: "cancelled" };
      },
    },
    migrations: migrations.ok ? migrations.value : null,
  });
  try {
    expect(main.storage).not.toBeNull();
    if (main.storage === null) {
      return;
    }
    const host = createSettingsEgressHost({ storage: main.storage });
    await work({
      ai: settingsAiCommandHandlers(main.storage, host),
      settings: settingsCommandHandlers(main.storage, host),
      host,
      storage: main.storage,
    });
  } finally {
    main.close();
    rmSync(root, { recursive: true, force: true });
  }
}
