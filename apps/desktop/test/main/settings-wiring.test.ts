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
  requestId: "settings-wiring",
  senderWebContentsId: 0,
};

it("reads the default prompt flag without writing it", async () => {
  await withWired(async ({ handlers, storage }) => {
    const writes = storage.writes;
    expect(
      await handlers.get("settings.getEgressPromptEnabled")?.({}, context),
    ).toEqual({ ok: true, value: { enabled: true } });
    expect(storage.writes).toBe(writes);
  });
});

it("sets the prompt flag and lists destinations after a grant", async () => {
  await withWired(async ({ handlers, host, ai }) => {
    expect(await saveTranslation(ai)).toMatchObject({ ok: true });
    const notices: string[] = [];
    host.subscribeConsentRequired((payload) => {
      notices.push(payload.requestId);
    });
    expect(
      await host.check({
        vendorId: "vendor-a",
        capability: "translation",
        host: "api.example.test",
      }),
    ).toBe("ask");
    expect(
      await handlers.get("settings.answerEgressConsent")?.(
        { requestId: notices[0] ?? "", granted: true },
        context,
      ),
    ).toEqual({ ok: true, value: { vendorId: "vendor-a" } });
    expect(
      await handlers.get("settings.listEgressDestinations")?.({}, context),
    ).toEqual({
      ok: true,
      value: [
        {
          vendorId: "vendor-a",
          providerName: "vendor-a",
          capabilities: [
            {
              id: "translation",
              name: "翻译",
              sends: ["text_to_translate"],
              status: "granted",
            },
          ],
        },
      ],
    });
    expect(
      await handlers.get("settings.setEgressPromptEnabled")?.(
        { enabled: false },
        context,
      ),
    ).toEqual({ ok: true, value: { enabled: false } });
    expect(
      await handlers.get("settings.getEgressPromptEnabled")?.({}, context),
    ).toEqual({ ok: true, value: { enabled: false } });
    expect(
      await handlers.get("settings.listEgressDestinations")?.({}, context),
    ).toMatchObject({
      ok: true,
      value: [
        {
          capabilities: [{ status: "prompt_disabled" }],
        },
      ],
    });
  });
});

it("records refuse, unanswered, and withdraw outcomes", async () => {
  await withWired(async ({ handlers, host, ai }) => {
    expect(await saveTranslation(ai)).toMatchObject({ ok: true });
    const notices: string[] = [];
    host.subscribeConsentRequired((payload) => {
      notices.push(payload.requestId);
    });
    await host.check({
      vendorId: "vendor-a",
      capability: "translation",
      host: "api.example.test",
    });
    expect(
      await handlers.get("settings.answerEgressConsent")?.(
        { requestId: notices[0] ?? "", granted: null },
        context,
      ),
    ).toEqual({ ok: true, value: { vendorId: "vendor-a" } });
    expect(host.listConsentRecords()).toEqual([]);
    await host.check({
      vendorId: "vendor-a",
      capability: "translation",
      host: "api.example.test",
    });
    expect(
      await handlers.get("settings.answerEgressConsent")?.(
        { requestId: notices[1] ?? "", granted: false },
        context,
      ),
    ).toEqual({ ok: true, value: { vendorId: "vendor-a" } });
    expect(
      await host.check({
        vendorId: "vendor-a",
        capability: "translation",
        host: "api.example.test",
      }),
    ).toBe("refused");
    expect(
      await handlers.get("settings.withdrawEgressConsent")?.(
        { vendorId: "vendor-a" },
        context,
      ),
    ).toEqual({
      ok: false,
      error: { code: "consent_not_granted", retryable: false },
    });
    expect(host.listConsentRecords()).toEqual([
      {
        vendorId: "vendor-a",
        capability: "translation",
        decision: "refused",
        host: "api.example.test",
      },
    ]);
  });
});

it("withdraws a grant and rejects a second answer of the same request", async () => {
  await withWired(async ({ handlers, host, ai }) => {
    expect(await saveTranslation(ai)).toMatchObject({ ok: true });
    const notices: string[] = [];
    host.subscribeConsentRequired((payload) => {
      notices.push(payload.requestId);
    });
    await host.check({
      vendorId: "vendor-a",
      capability: "translation",
      host: "api.example.test",
    });
    const requestId = notices[0] ?? "";
    expect(
      await handlers.get("settings.answerEgressConsent")?.(
        { requestId, granted: true },
        context,
      ),
    ).toMatchObject({ ok: true });
    expect(
      await handlers.get("settings.answerEgressConsent")?.(
        { requestId, granted: true },
        context,
      ),
    ).toEqual({
      ok: false,
      error: { code: "unknown_request", retryable: false },
    });
    expect(
      await handlers.get("settings.withdrawEgressConsent")?.(
        { vendorId: "vendor-a" },
        context,
      ),
    ).toEqual({ ok: true, value: { vendorId: "vendor-a" } });
    expect(host.listConsentRecords()).toEqual([]);
    expect(
      await handlers.get("settings.withdrawEgressConsent")?.(
        { vendorId: "vendor-a" },
        context,
      ),
    ).toEqual({
      ok: false,
      error: { code: "consent_not_granted", retryable: false },
    });
  });
});

it("rejects invalid payloads on the write channels", async () => {
  await withWired(async ({ handlers }) => {
    expect(
      await handlers.get("settings.setEgressPromptEnabled")?.(
        { enabled: "no" },
        context,
      ),
    ).toEqual({
      ok: false,
      error: { code: "invalid_payload", retryable: false },
    });
    expect(
      await handlers.get("settings.answerEgressConsent")?.(
        { requestId: "", granted: true },
        context,
      ),
    ).toEqual({
      ok: false,
      error: { code: "invalid_payload", retryable: false },
    });
    expect(
      await handlers.get("settings.withdrawEgressConsent")?.(
        { vendorId: "" },
        context,
      ),
    ).toEqual({
      ok: false,
      error: { code: "invalid_payload", retryable: false },
    });
    expect(
      await handlers.get("settings.answerEgressConsent")?.(
        { requestId: "missing", granted: true },
        context,
      ),
    ).toEqual({
      ok: false,
      error: { code: "unknown_request", retryable: false },
    });
  });
});

it("returns handler_threw for every egress channel when storage is unavailable", async () => {
  const handlers = settingsCommandHandlers(null);
  const closed = {
    ok: false,
    error: { code: "handler_threw", retryable: true },
  };
  for (const channel of [
    "settings.getEgressPromptEnabled",
    "settings.setEgressPromptEnabled",
    "settings.listEgressDestinations",
    "settings.answerEgressConsent",
    "settings.withdrawEgressConsent",
  ]) {
    expect(await handlers.get(channel)?.({}, context)).toEqual(closed);
  }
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

async function withWired(
  work: (input: {
    readonly handlers: ReturnType<typeof settingsCommandHandlers>;
    readonly host: ReturnType<typeof createSettingsEgressHost>;
    readonly ai: ReturnType<typeof settingsAiCommandHandlers>;
    readonly storage: NonNullable<
      ReturnType<typeof createLibraryMain>["storage"]
    >;
  }) => Promise<void>,
): Promise<void> {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-settings-wiring-"));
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
      handlers: settingsCommandHandlers(main.storage, host),
      host,
      ai: settingsAiCommandHandlers(main.storage, host),
      storage: main.storage,
    });
  } finally {
    main.close();
    rmSync(root, { recursive: true, force: true });
  }
}
