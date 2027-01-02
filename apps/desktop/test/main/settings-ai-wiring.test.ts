import { Buffer } from "node:buffer";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { createLibraryMain } from "@oi/feature-library/main";
import { settingsMigrationsDirectory } from "@oi/feature-settings/main";
import { readSliceMigrations } from "@oi/platform-node";
import { expect, it, vi } from "vitest";

import { createSettingsEgressHost } from "../../src/main/settings-egress-host.js";
import { settingsAiCommandHandlers } from "../../src/main/settings-ai-wiring.js";

const encryption = vi.hoisted(() => ({ available: true }));

vi.mock("electron", () => {
  return {
    safeStorage: {
      isEncryptionAvailable() {
        return encryption.available;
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

const context = {
  requestId: "settings-ai",
  senderWebContentsId: 0,
};

it("reports unconfigured AI services before any save", async () => {
  await withAi(async ({ handlers }) => {
    expect(
      await handlers.get("settings.getAiServiceStatus")?.({}, context),
    ).toEqual({
      ok: true,
      value: {
        multimodal: "unconfigured",
        translation: "unconfigured",
        termExtraction: "unconfigured",
        qa: "unconfigured",
      },
    });
  });
});

it("saves an AI service without returning the secret", async () => {
  await withAi(async ({ handlers, host }) => {
    const saved = await handlers.get("settings.saveAiService")?.(
      translationDraft(),
      context,
    );
    expect(saved).toEqual({
      ok: true,
      value: {
        capability: "translation",
        vendorId: "vendor-a",
        format: "openai-chat",
        baseUrl: "https://api.example.test/v1",
        modelId: "model-a",
        allowedHosts: ["api.example.test"],
      },
    });
    expect(JSON.stringify(saved)).not.toContain("oitest_ai_service_key");
    expect(
      await handlers.get("settings.getAiServiceStatus")?.({}, context),
    ).toEqual({
      ok: true,
      value: {
        multimodal: "unconfigured",
        translation: "configured",
        termExtraction: "unconfigured",
        qa: "unconfigured",
      },
    });
    expect(
      await host.check({
        vendorId: "vendor-a",
        capability: "translation",
        host: "api.example.test",
      }),
    ).toBe("ask");
  });
});

it("reports term-extraction configured from set_providers after save", async () => {
  await withAi(async ({ handlers, host }) => {
    const saved = await handlers.get("settings.saveAiService")?.(
      {
        ...translationDraft(),
        capability: "term-extraction",
      },
      context,
    );
    expect(saved).toMatchObject({
      ok: true,
      value: { capability: "term-extraction", vendorId: "vendor-a" },
    });
    expect(
      await handlers.get("settings.getAiServiceStatus")?.({}, context),
    ).toEqual({
      ok: true,
      value: {
        multimodal: "unconfigured",
        translation: "unconfigured",
        termExtraction: "configured",
        qa: "unconfigured",
      },
    });
    const notices: unknown[] = [];
    host.subscribeConsentRequired((payload) => {
      notices.push(payload);
    });
    expect(
      await host.check({
        vendorId: "vendor-a",
        capability: "term-extraction",
        host: "api.example.test",
      }),
    ).toBe("ask");
    expect(JSON.stringify(notices)).toContain("text_layer_only");
    expect(JSON.stringify(notices)).toContain("术语抽取");
  });
});

it("returns save_failed for an incomplete AI draft", async () => {
  await withAi(async ({ handlers }) => {
    expect(
      await handlers.get("settings.saveAiService")?.(
        { vendorId: "vendor-a" },
        context,
      ),
    ).toEqual({
      ok: false,
      error: { code: "save_failed", retryable: false },
    });
  });
});

it("returns secret_unavailable when encryption is off", async () => {
  encryption.available = false;
  try {
    await withAi(async ({ handlers }) => {
      expect(
        await handlers.get("settings.saveAiService")?.(
          translationDraft(),
          context,
        ),
      ).toEqual({
        ok: false,
        error: { code: "secret_unavailable", retryable: false },
      });
      expect(
        await handlers.get("settings.getAiServiceStatus")?.({}, context),
      ).toEqual({
        ok: true,
        value: {
          multimodal: "unconfigured",
          translation: "unconfigured",
          termExtraction: "unconfigured",
          qa: "unconfigured",
        },
      });
    });
  } finally {
    encryption.available = true;
  }
});

it("returns handler_threw when storage is unavailable", async () => {
  const handlers = settingsAiCommandHandlers(null);
  const closed = {
    ok: false,
    error: { code: "handler_threw", retryable: true },
  };
  expect(await handlers.get("settings.saveAiService")?.({}, context)).toEqual(
    closed,
  );
  expect(
    await handlers.get("settings.getAiServiceStatus")?.({}, context),
  ).toEqual(closed);
});

function translationDraft(): Record<string, unknown> {
  return {
    capability: "translation",
    vendorId: "vendor-a",
    format: "openai-chat",
    baseUrl: "https://api.example.test/v1",
    modelId: "model-a",
    allowedHosts: ["api.example.test"],
    secret: "oitest_ai_service_key",
  };
}

async function withAi(
  work: (input: {
    readonly handlers: ReturnType<typeof settingsAiCommandHandlers>;
    readonly host: ReturnType<typeof createSettingsEgressHost>;
  }) => Promise<void>,
): Promise<void> {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-settings-ai-"));
  const settings = readSliceMigrations(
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
    migrations: settings.ok ? settings.value : null,
  });
  try {
    expect(main.storage).not.toBeNull();
    if (main.storage === null) {
      return;
    }
    const host = createSettingsEgressHost({ storage: main.storage });
    await work({
      handlers: settingsAiCommandHandlers(main.storage, host),
      host,
    });
  } finally {
    main.close();
    rmSync(root, { recursive: true, force: true });
  }
}
