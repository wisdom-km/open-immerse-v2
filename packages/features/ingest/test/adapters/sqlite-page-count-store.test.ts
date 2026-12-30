import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import {
  openAppStorage,
  readSliceMigrations,
  type AppStorage,
} from "@oi/platform-node";
import { expect, it } from "vitest";

import {
  applyIngestMigrations,
  ingestMigrationsDirectory,
} from "../../src/adapters/apply-ingest-migrations.js";
import { createSqlitePageCountStore } from "../../src/adapters/sqlite-page-count-store.js";

const DOC = "doc-legacy-pages";

it("applies ing_document_page_counts idempotently and round-trips a page count", () => {
  withStorage((storage) => {
    applyIngestMigrations(storage);
    applyIngestMigrations(storage);
    const store = createSqlitePageCountStore(storage);
    store.write(DOC, 5);
    expect(store.read(DOC)).toBe(5);
    store.write(DOC, 7);
    expect(store.read(DOC)).toBe(7);
  });
});

it("keeps legacy ing_document_page_counts rows after ingest migrations run", () => {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-ingest-legacy-pages-"));
  try {
    const first = openBare(root);
    first.execute(`CREATE TABLE IF NOT EXISTS ing_document_page_counts (
      document_id TEXT PRIMARY KEY CHECK (length(document_id) >= 1),
      page_count INTEGER NOT NULL CHECK (page_count >= 1)
    )`);
    first.execute(
      "INSERT INTO ing_document_page_counts (document_id, page_count) VALUES (?, ?)",
      [DOC, 5],
    );
    expect(
      first.query(
        "SELECT migration_id FROM schema_migrations WHERE slice = ? AND version = ?",
        ["ingest", 1],
      ),
    ).toBeUndefined();
    first.close();

    const migrated = openIngest(root);
    const recorded = migrated.query(
      "SELECT migration_id FROM schema_migrations WHERE slice = ? AND version = ?",
      ["ingest", 1],
    );
    expect(recorded?.migration_id).toBe("0001_ing_document_page_counts.sql");
    const store = createSqlitePageCountStore(migrated);
    expect(store.read(DOC)).toBe(5);
    migrated.close();
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

function withStorage(run: (storage: AppStorage) => void): void {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-ingest-page-counts-"));
  const storage = openBare(root);
  try {
    run(storage);
  } finally {
    storage.close();
    rmSync(root, { recursive: true, force: true });
  }
}

function openBare(root: string): AppStorage {
  const opened = openAppStorage({
    dataRoot: root,
    clock: { nowMs: () => 1_700_000_000_000 },
  });
  if (!opened.ok) {
    throw new Error(opened.error.code);
  }
  return opened.value;
}

function openIngest(root: string): AppStorage {
  const migrations = readSliceMigrations("ingest", ingestMigrationsDirectory());
  if (!migrations.ok) {
    throw new Error(migrations.error.code);
  }
  const opened = openAppStorage({
    dataRoot: root,
    clock: { nowMs: () => 1_700_000_000_000 },
    migrations: migrations.value,
  });
  if (!opened.ok) {
    throw new Error(opened.error.code);
  }
  return opened.value;
}
