import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { createLibraryMain } from "@oi/feature-library/main";
import { settingsMigrationsDirectory } from "@oi/feature-settings/main";
import { readSliceMigrations } from "@oi/platform-node";
import { expect, it } from "vitest";

import { readStoredBinding } from "../../src/main/ai-binding-reader.js";

it("rejects a qa binding whose credential slot is not ai_qa", () => {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-ai-binding-"));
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
    main.storage.execute(
      `INSERT INTO set_providers (
        vendor_id, format, base_url, model_id, allowed_hosts, purpose, credential_slot
      ) VALUES (?, 'openai-chat', 'https://api.example.test/v1', 'qa-model', ?, 'qa', 'ai_qa')`,
      ["vendor-qa", JSON.stringify(["api.example.test"])],
    );
    expect(readStoredBinding(main.storage, "qa")?.credentialSlot).toBe("ai_qa");
    main.storage.execute(
      "UPDATE set_providers SET credential_slot = ? WHERE purpose = ?",
      ["ai_translation", "qa"],
    );
    expect(readStoredBinding(main.storage, "qa")).toBeNull();
  } finally {
    main.close();
    rmSync(root, { recursive: true, force: true });
  }
});

it("enables streaming only on the qa binding", () => {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-ai-binding-stream-"));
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
    insertBinding(main.storage, "qa", "ai_qa");
    insertBinding(main.storage, "translation", "ai_translation");
    insertBinding(main.storage, "term-extraction", "ai_term_extraction");
    insertBinding(main.storage, "multimodal", "ai_multimodal");
    expect(readStoredBinding(main.storage, "qa")?.capabilities.streaming).toBe(
      true,
    );
    expect(
      readStoredBinding(main.storage, "translation")?.capabilities.streaming,
    ).toBe(false);
    expect(
      readStoredBinding(main.storage, "term-extraction")?.capabilities
        .streaming,
    ).toBe(false);
    expect(
      readStoredBinding(main.storage, "multimodal")?.capabilities.streaming,
    ).toBe(false);
  } finally {
    main.close();
    rmSync(root, { recursive: true, force: true });
  }
});

function insertBinding(
  storage: NonNullable<ReturnType<typeof createLibraryMain>["storage"]>,
  purpose: string,
  slot: string,
): void {
  storage.execute(
    `INSERT INTO set_providers (
      vendor_id, format, base_url, model_id, allowed_hosts, purpose, credential_slot
    ) VALUES (?, 'openai-chat', 'https://api.example.test/v1', 'model', ?, ?, ?)`,
    [`vendor-${purpose}`, JSON.stringify(["api.example.test"]), purpose, slot],
  );
}
