import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { openAppStorage, type AppStorage } from "@oi/platform-node";
import { expect, it, vi } from "vitest";

import { createPageCountResolver } from "../../src/main/page-count-resolver.js";

vi.mock("electron", () => {
  return {
    app: {},
    BrowserWindow: {},
    dialog: {},
    Menu: {},
    protocol: {},
  };
});

const DOC = "doc-legacy-resolver";

it("reads a legacy ing_document_page_counts row after ingest migrations run", () => {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-page-count-legacy-"));
  try {
    const first = openStorage(root);
    first.execute(`CREATE TABLE IF NOT EXISTS ing_document_page_counts (
      document_id TEXT PRIMARY KEY CHECK (length(document_id) >= 1),
      page_count INTEGER NOT NULL CHECK (page_count >= 1)
    )`);
    first.execute(
      "INSERT INTO ing_document_page_counts (document_id, page_count) VALUES (?, ?)",
      [DOC, 5],
    );
    first.close();

    const restarted = openStorage(root);
    const resolver = createPageCountResolver({
      storage: restarted,
      extractor: rejectingExtractor(),
    });
    expect(resolver.recorded(DOC)).toBe(5);
    restarted.close();
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

it("records ingest migrations and keeps legacy page-count rows when the wired library opens", async () => {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-page-count-wired-"));
  const dataRoot = path.join(root, "data");
  try {
    const first = openStorage(dataRoot);
    first.execute(`CREATE TABLE IF NOT EXISTS ing_document_page_counts (
      document_id TEXT PRIMARY KEY CHECK (length(document_id) >= 1),
      page_count INTEGER NOT NULL CHECK (page_count >= 1)
    )`);
    first.execute(
      "INSERT INTO ing_document_page_counts (document_id, page_count) VALUES (?, ?)",
      [DOC, 5],
    );
    first.close();

    const { openWiredLibrary } = await import(
      "../../src/main/library-wiring.js"
    );
    const main = openWiredLibrary(dataRoot);
    try {
      if (main.storage === null) {
        throw new Error("storage missing");
      }
      const recorded = main.storage.query(
        "SELECT migration_id FROM schema_migrations WHERE slice = ? AND version = ?",
        ["ingest", 1],
      );
      expect(recorded?.migration_id).toBe("0001_ing_document_page_counts.sql");
      const resolver = createPageCountResolver({
        storage: main.storage,
        extractor: rejectingExtractor(),
      });
      expect(resolver.recorded(DOC)).toBe(5);
    } finally {
      main.close();
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

function rejectingExtractor() {
  return {
    extract() {
      return Promise.resolve({
        ok: false as const,
        error: { code: "rejected" as const, retryable: false },
      });
    },
  };
}

function openStorage(root: string): AppStorage {
  const opened = openAppStorage({
    dataRoot: root,
    clock: { nowMs: () => 1_700_000_000_000 },
  });
  if (!opened.ok) {
    throw new Error(opened.error.code);
  }
  return opened.value;
}
