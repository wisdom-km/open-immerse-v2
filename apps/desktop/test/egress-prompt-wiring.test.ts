import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { createLibraryMain } from "@oi/feature-library/main";
import { createSettingsEgressCore } from "@oi/feature-settings/main";
import { settingsMigrationsDirectory } from "@oi/feature-settings/main";
import { readSliceMigrations } from "@oi/platform-node";
import { expect, it, vi } from "vitest";

import { settingsCommandHandlers } from "../src/main/settings-wiring.js";

vi.mock("electron", () => {
  return {
    safeStorage: {
      isEncryptionAvailable() {
        return false;
      },
    },
  };
});

it("reads the stored egress prompt flag and does not write a default", async () => {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-egress-prompt-"));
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
    const before = main.storage.query(
      "SELECT enabled FROM set_egress_prompt WHERE id = 1",
    );
    const writes = main.storage.writes;
    const handlers = settingsCommandHandlers(main.storage);
    const read = handlers.get("settings.getEgressPromptEnabled");
    expect(read).toBeDefined();
    expect(await read?.({}, context)).toEqual({
      ok: true,
      value: { enabled: true },
    });
    expect(main.storage.writes).toBe(writes);
    expect(
      main.storage.query("SELECT enabled FROM set_egress_prompt WHERE id = 1"),
    ).toEqual(before);
    createSettingsEgressCore(main.storage, {
      consentRequired() {
        return undefined;
      },
    }).setPrompt({ enabled: false });
    expect(await read?.({}, context)).toEqual({
      ok: true,
      value: { enabled: false },
    });
  } finally {
    main.close();
    rmSync(root, { recursive: true, force: true });
  }
});

it("returns handler_threw when storage is unavailable", async () => {
  const handlers = settingsCommandHandlers(null);
  expect(
    await handlers.get("settings.getEgressPromptEnabled")?.({}, context),
  ).toEqual({
    ok: false,
    error: { code: "handler_threw", retryable: true },
  });
});

const context = {
  requestId: "egress",
  senderWebContentsId: 0,
};
