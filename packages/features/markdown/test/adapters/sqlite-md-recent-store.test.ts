import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  openAppStorage,
  readSliceMigrations,
  type AppStorage,
} from "@oi/platform-node";
import { expect, it } from "vitest";

import { createSqliteMdRecentStore } from "../../src/adapters/sqlite-md-recent-store.js";

it("applies md_recent and resolves a path that list does not return", () => {
  withStorage((storage) => {
    const migration = storage.query(
      "SELECT migration_id FROM schema_migrations WHERE slice = ? AND version = ?",
      ["markdown", 1],
    );
    expect(migration?.migration_id).toBe("0001_md_recent.sql");
    const tables = storage.queryAll(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'md_recent'",
    );
    expect(tables).toHaveLength(1);

    const store = createSqliteMdRecentStore(storage);
    const absolute = "/secret/root/note.md";
    const remembered = store.remember({
      path: absolute,
      fileName: "note.md",
      folderName: "root",
    });
    expect(remembered.ok).toBe(true);
    if (!remembered.ok) {
      return;
    }
    const again = store.remember({
      path: absolute,
      fileName: "note.md",
      folderName: "root",
    });
    expect(again.ok && again.value.recentId).toBe(remembered.value.recentId);
    const other = store.remember({
      path: "/secret/other/paper.md",
      fileName: "paper.md",
      folderName: "other",
    });
    expect(other.ok).toBe(true);

    const listed = store.list();
    expect(listed.map((item) => item.fileName)).toEqual([
      "paper.md",
      "note.md",
    ]);
    expect(Object.keys(listed[0] ?? {})).toEqual([
      "recentId",
      "fileName",
      "folderName",
    ]);
    expect(JSON.stringify(listed)).not.toContain("/secret");
    const resolved = store.resolve(remembered.value.recentId);
    expect(resolved.ok && resolved.value).toBe(absolute);
    const stored = storage.query(
      "SELECT path FROM md_recent WHERE recent_id = ?",
      [remembered.value.recentId],
    );
    expect(stored?.path).toBe(absolute);
    const missing = store.resolve("absent");
    expect(missing.ok).toBe(false);
    if (!missing.ok) {
      expect(missing.error.code).toBe("not_found");
    }
  });
});

function withStorage(run: (storage: AppStorage) => void): void {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-md-recent-"));
  const migrations = readSliceMigrations(
    "markdown",
    fileURLToPath(new URL("../../migrations", import.meta.url)),
  );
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
  try {
    run(opened.value);
  } finally {
    opened.value.close();
    rmSync(root, { recursive: true, force: true });
  }
}
