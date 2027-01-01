import { Buffer } from "node:buffer";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { createLibraryMain } from "@oi/feature-library/main";
import { settingsMigrationsDirectory } from "@oi/feature-settings/main";
import { readSliceMigrations, type AppStorage } from "@oi/platform-node";
import { expect, it, vi } from "vitest";

import type { IpcCommandContext } from "../../src/main/ipc/ipc-router.js";
import { openWiredLibrary } from "../../src/main/library-wiring.js";
import { markdownMigrationSources } from "../../src/main/markdown-wiring.js";
import { createPageFactsSqliteStore } from "../../src/main/page-facts-sqlite-store.js";
import { createSettingsEgressHost } from "../../src/main/settings-egress-host.js";
import { settingsCommandHandlers } from "../../src/main/settings-wiring.js";
import { createDesktopTextLayerSource } from "../../src/main/terms-text-layer.js";
import {
  createTermsHost,
  termExtractionMigrationSources,
} from "../../src/main/terms-wiring.js";

vi.mock("electron", () => {
  return {
    app: {
      on() {
        return undefined;
      },
    },
    BrowserWindow: { getAllWindows: () => [] },
    dialog: { showOpenDialogSync: () => [] },
    Menu: {
      setApplicationMenu: () => undefined,
      buildFromTemplate: () => [],
    },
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

const DOC = "ab".repeat(32);
const context: IpcCommandContext = {
  requestId: "terms-wiring",
  senderWebContentsId: 0,
};

it("registers the eight terms commands and keeps getTerms read-only", async () => {
  await withHost(async ({ host, storage }) => {
    seedDocument(storage);
    seedProvider(storage);
    expect([...host.handlers.keys()].sort()).toEqual([
      "terms.addGlossaryEntry",
      "terms.answerExtractionConsent",
      "terms.cancelExtraction",
      "terms.deleteGlossaryEntry",
      "terms.get",
      "terms.listGlossary",
      "terms.retry",
      "terms.updateGlossaryEntry",
    ]);
    const before = storage.query(
      "SELECT status FROM tx_documents WHERE document_id = ?",
      [DOC],
    );
    const got = await call(host, "terms.get", { documentId: DOC });
    expect(got).toMatchObject({ ok: true, value: { status: "needs_consent" } });
    expect(
      storage.query("SELECT status FROM tx_documents WHERE document_id = ?", [
        DOC,
      ]),
    ).toEqual(before);
  });
});

it("cancels an extracting job and returns declined", async () => {
  await withHost(async ({ host, storage }) => {
    seedDocument(storage);
    seedProvider(storage);
    await call(host, "terms.get", { documentId: DOC });
    storage.execute(
      `INSERT INTO tx_documents (
        document_id, status, job_id, pages_done, pages_total, spent_json,
        failure_kind, extractor_version, consent, updated_at
      ) VALUES (?, 'extracting', 'term-1', 0, 1, '\"unknown\"', NULL, NULL, 'once', '2026-01-01T00:00:00.000Z')
      ON CONFLICT(document_id) DO UPDATE SET
        status = 'extracting', job_id = 'term-1', consent = 'once'`,
      [DOC],
    );
    expect(
      await call(host, "terms.cancelExtraction", {
        documentId: DOC,
        jobId: "term-other",
      }),
    ).toMatchObject({ ok: false, error: { code: "not_found" } });
    expect(
      await call(host, "terms.cancelExtraction", {
        documentId: DOC,
        jobId: "term-1",
      }),
    ).toMatchObject({ ok: true, value: { status: "declined" } });
    expect(await call(host, "terms.get", { documentId: DOC })).toMatchObject({
      ok: true,
      value: { status: "declined" },
    });
  });
});

it("returns declined after cancel and idle after long-term consent", async () => {
  await withHost(async ({ host, storage }) => {
    seedDocument(storage);
    seedProvider(storage);
    const cancelled = await call(host, "terms.answerExtractionConsent", {
      documentId: DOC,
      decision: "cancel",
    });
    expect(cancelled).toMatchObject({
      ok: true,
      value: { status: "declined" },
    });
    expect(await call(host, "terms.get", { documentId: DOC })).toMatchObject({
      ok: true,
      value: { status: "declined" },
    });
    storage.execute("INSERT INTO tx_always_vendors (vendor_id) VALUES (?)", [
      "vendor-a",
    ]);
    storage.execute(
      "UPDATE tx_documents SET status = 'idle', consent = 'always_vendor' WHERE document_id = ?",
      [DOC],
    );
    expect(await call(host, "terms.get", { documentId: DOC })).toMatchObject({
      ok: true,
      value: { status: "idle" },
    });
  });
});

it("does not emit the global two-button egress dialog", async () => {
  await withHost(async ({ host, storage }) => {
    seedDocument(storage);
    seedProvider(storage);
    const notices: unknown[] = [];
    const egress = createSettingsEgressHost({ storage });
    egress.subscribeConsentRequired((payload) => {
      notices.push(payload);
    });
    await call(host, "terms.answerExtractionConsent", {
      documentId: DOC,
      decision: "once",
    });
    expect(notices).toEqual([]);
  });
});

it("reads only text-layer glyphs and never returns a local path", async () => {
  await withHost(async ({ storage }) => {
    seedDocument(storage);
    const layer = await createDesktopTextLayerSource(storage).read(DOC);
    expect(layer?.pages[0]?.text).toBe("Attention is all you need");
    expect(JSON.stringify(layer)).not.toContain("/tmp/secret-paper.pdf");
    expect(JSON.stringify(layer)).not.toContain("%PDF");
  });
});

it("reports library and document glossary conflicts without rewriting translations", async () => {
  await withHost(async ({ host, storage }) => {
    seedDocument(storage);
    const added = await call(host, "terms.addGlossaryEntry", {
      source: "attention",
      target: "注意力",
    });
    expect(added).toMatchObject({
      ok: true,
      value: { kind: "added" },
    });
    expect(
      await call(host, "terms.addGlossaryEntry", {
        source: "attention",
        target: "关注",
      }),
    ).toEqual({
      ok: true,
      value: { kind: "conflict", existingTarget: "注意力" },
    });
    const documentAdd = await host.addGlossary(
      { source: "attention", target: "注意" },
      { kind: "document", documentId: DOC },
    );
    expect(documentAdd).toMatchObject({ ok: true, value: { kind: "added" } });
    expect(
      await host.addGlossary(
        { source: "attention", target: "留意" },
        { kind: "document", documentId: DOC },
      ),
    ).toEqual({
      ok: true,
      value: { kind: "conflict", existingTarget: "注意" },
    });
    expect(
      await call(host, "terms.updateGlossaryEntry", {
        source: "attention",
        target: "注意力机制",
      }),
    ).toMatchObject({ ok: true });
    expect(
      await call(host, "terms.deleteGlossaryEntry", { source: "attention" }),
    ).toMatchObject({ ok: true });
    expect(
      storage.query("SELECT name FROM sqlite_master WHERE name = 'tr_blocks'"),
    ).toBeUndefined();
  });
});

it("clears long-term consent on withdraw even when settings has no grant", async () => {
  await withHost(async ({ host, storage }) => {
    seedDocument(storage);
    seedProvider(storage);
    storage.execute("INSERT INTO tx_always_vendors (vendor_id) VALUES (?)", [
      "vendor-a",
    ]);
    storage.execute(
      "UPDATE tx_documents SET consent = 'always_vendor', status = 'idle' WHERE document_id = ?",
      [DOC],
    );
    const handlers = settingsCommandHandlers(
      storage,
      createSettingsEgressHost({ storage }),
    );
    expect(
      await handlers.get("settings.withdrawEgressConsent")?.(
        { vendorId: "vendor-a" },
        context,
      ),
    ).toEqual({ ok: true, value: { vendorId: "vendor-a" } });
    expect(
      storage.query(
        "SELECT vendor_id FROM tx_always_vendors WHERE vendor_id = ?",
        ["vendor-a"],
      ),
    ).toBeUndefined();
    expect(await call(host, "terms.get", { documentId: DOC })).toMatchObject({
      ok: true,
      value: { status: "needs_consent" },
    });
  });
});

it("upgrades an old library without dropping existing rows", () => {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-terms-legacy-"));
  const dataRoot = path.join(root, "data");
  try {
    const settings = readSliceMigrations(
      "settings",
      settingsMigrationsDirectory(),
    );
    const first = createLibraryMain({
      dataRoot,
      clock: { nowMs: () => Date.now() },
      pickPdf: {
        pick() {
          return { kind: "cancelled" };
        },
      },
      migrations: settings.ok ? settings.value : null,
    });
    expect(first.storage).not.toBeNull();
    if (first.storage === null) {
      return;
    }
    first.storage.execute(
      `INSERT INTO lib_entries (id, file_name, title, original_path, added_at)
       VALUES (?, 'paper.pdf', 'Paper', '/tmp/secret-paper.pdf', '2026-01-01T00:00:00.000Z')`,
      [DOC],
    );
    first.close();
    const upgraded = openWiredLibrary(dataRoot, settingsMigrationsDirectory(), [
      ...markdownMigrationSources(),
      ...termExtractionMigrationSources(),
    ]);
    try {
      expect(upgraded.storage).not.toBeNull();
      if (upgraded.storage === null) {
        return;
      }
      expect(
        upgraded.storage.query("SELECT id FROM lib_entries WHERE id = ?", [DOC])
          ?.id,
      ).toBe(DOC);
      expect(
        upgraded.storage.query(
          "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'tx_glossary_library'",
        )?.name,
      ).toBe("tx_glossary_library");
      expect(
        upgraded.storage.query(
          "SELECT migration_id FROM schema_migrations WHERE slice = ? AND version = ?",
          ["term-extraction", 1],
        )?.migration_id,
      ).toBe("0001_tx_terms.sql");
    } finally {
      upgraded.close();
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

async function withHost(
  work: (input: {
    readonly host: ReturnType<typeof createTermsHost>;
    readonly storage: AppStorage;
  }) => Promise<void>,
): Promise<void> {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-terms-wiring-"));
  const main = openWiredLibrary(
    path.join(root, "data"),
    settingsMigrationsDirectory(),
    [...markdownMigrationSources(), ...termExtractionMigrationSources()],
  );
  try {
    expect(main.storage).not.toBeNull();
    if (main.storage === null) {
      return;
    }
    const host = createTermsHost(main.storage);
    try {
      await work({ host, storage: main.storage });
    } finally {
      host.close();
    }
  } finally {
    main.close();
    rmSync(root, { recursive: true, force: true });
  }
}

function seedDocument(storage: AppStorage): void {
  storage.execute(
    `INSERT INTO lib_entries (id, file_name, title, original_path, added_at)
     VALUES (?, 'paper.pdf', 'Paper', '/tmp/secret-paper.pdf', '2026-01-01T00:00:00.000Z')`,
    [DOC],
  );
  createPageFactsSqliteStore(storage);
  storage.execute(
    `INSERT INTO ing_page_facts (
      document_id, page, extracted, text_layer, recognized, adopted,
      translation_complete, recognition_failed, recognition_retryable,
      translation_failed, translation_retryable, text_layer_json
    ) VALUES (?, 1, 1, 'trusted', 0, 0, 0, 0, 0, 0, 0, ?)`,
    [
      DOC,
      JSON.stringify({
        glyphs: [{ text: "Attention is all you need" }],
      }),
    ],
  );
}

function seedProvider(storage: AppStorage): void {
  storage.execute(
    `INSERT INTO set_providers (
      vendor_id, format, base_url, model_id, allowed_hosts, purpose, credential_slot
    ) VALUES (?, 'openai-chat', 'https://api.example.test/v1', 'model-a', ?, 'term-extraction', 'ai_term_extraction')`,
    ["vendor-a", JSON.stringify(["api.example.test"])],
  );
}

async function call(
  host: ReturnType<typeof createTermsHost>,
  channel: string,
  payload: unknown,
): Promise<unknown> {
  return host.handlers.get(channel)?.(payload, context);
}
