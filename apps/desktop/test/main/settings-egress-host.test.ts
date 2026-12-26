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
import { settingsCommandHandlers } from "../../src/main/settings-wiring.js";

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

const context = {
  requestId: "egress-host",
  senderWebContentsId: 0,
};

it("shares one host so a settings write is visible to egress check", async () => {
  await withStorage(async (storage) => {
    const host = createSettingsEgressHost({ storage });
    const settings = settingsCommandHandlers(storage, host);
    const ai = settingsAiCommandHandlers(storage, host);
    expect(await saveTranslation(ai)).toMatchObject({ ok: true });
    expect(
      await host.check({
        vendorId: "vendor-a",
        capability: "translation",
        host: "api.example.test",
      }),
    ).toBe("ask");
    expect(
      await settings.get("settings.setEgressPromptEnabled")?.(
        { enabled: false },
        context,
      ),
    ).toEqual({ ok: true, value: { enabled: false } });
    expect(host.promptEnabled()).toBe(false);
    expect(
      await host.check({
        vendorId: "vendor-a",
        capability: "translation",
        host: "api.example.test",
      }),
    ).toBe("allow");
  });
});

it("answers a pending consent on the same host that emitted it", async () => {
  await withStorage(async (storage) => {
    const host = createSettingsEgressHost({ storage });
    const settings = settingsCommandHandlers(storage, host);
    const ai = settingsAiCommandHandlers(storage, host);
    const notices: string[] = [];
    host.subscribeConsentRequired((payload) => {
      notices.push(payload.requestId);
    });
    expect(await saveTranslation(ai)).toMatchObject({ ok: true });
    expect(
      await host.check({
        vendorId: "vendor-a",
        capability: "translation",
        host: "api.example.test",
      }),
    ).toBe("ask");
    expect(notices).toHaveLength(1);
    const requestId = notices[0] ?? "";
    expect(
      await settings.get("settings.answerEgressConsent")?.(
        { requestId, granted: true },
        context,
      ),
    ).toEqual({ ok: true, value: { vendorId: "vendor-a" } });
    expect(
      await host.check({
        vendorId: "vendor-a",
        capability: "translation",
        host: "api.example.test",
      }),
    ).toBe("allow");
    expect(host.listConsentRecords()).toEqual([
      {
        vendorId: "vendor-a",
        capability: "translation",
        decision: "granted",
        host: "api.example.test",
      },
    ]);
  });
});

it("does not answer a request remembered by a different host", async () => {
  await withStorage(async (storage) => {
    const first = createSettingsEgressHost({ storage });
    const second = createSettingsEgressHost({ storage });
    const settings = settingsCommandHandlers(storage, second);
    const ai = settingsAiCommandHandlers(storage, first);
    const notices: string[] = [];
    first.subscribeConsentRequired((payload) => {
      notices.push(payload.requestId);
    });
    expect(await saveTranslation(ai)).toMatchObject({ ok: true });
    expect(
      await first.check({
        vendorId: "vendor-a",
        capability: "translation",
        host: "api.example.test",
      }),
    ).toBe("ask");
    expect(
      await settings.get("settings.answerEgressConsent")?.(
        { requestId: notices[0] ?? "", granted: true },
        context,
      ),
    ).toEqual({
      ok: false,
      error: { code: "unknown_request", retryable: false },
    });
  });
});

async function saveTranslation(
  ai: ReturnType<typeof settingsAiCommandHandlers>,
): Promise<unknown> {
  return ai.get("settings.saveAiService")?.(
    {
      capability: "translation",
      vendorId: "vendor-a",
      format: "openai-chat",
      baseUrl: "https://api.example.test/v1",
      modelId: "model-a",
      allowedHosts: ["api.example.test"],
      secret: "oitest_ai_service_key",
    },
    context,
  );
}

async function withStorage(
  work: (
    storage: NonNullable<ReturnType<typeof createLibraryMain>["storage"]>,
  ) => Promise<void>,
): Promise<void> {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-egress-host-"));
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
    await work(main.storage);
  } finally {
    main.close();
    rmSync(root, { recursive: true, force: true });
  }
}
