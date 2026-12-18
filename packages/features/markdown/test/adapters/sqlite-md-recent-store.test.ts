import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  openAppStorage,
  readSliceMigrations,
  type AppStorage,
} from "@oi/platform-node";
import { expect, it } from "vitest";

import { presenceFromErrno } from "../../src/adapters/recent-file-presence.js";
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
      "presence",
    ]);
    expect(listed.every((item) => item.presence === "absent")).toBe(true);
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

it("treats only ENOENT as absent", () => {
  expect(presenceFromErrno("ENOENT")).toBe("absent");
  expect(presenceFromErrno("EACCES")).toBe("unreadable");
  expect(presenceFromErrno("EPERM")).toBe("unreadable");
  expect(presenceFromErrno("ENOTDIR")).toBe("unreadable");
  expect(presenceFromErrno("")).toBe("unreadable");
});

it("removes one recent row and leaves the file on disk", () => {
  withStorage((storage, root) => {
    const note = path.join(root, "note.md");
    writeFileSync(note, "# Hi\n");
    const store = createSqliteMdRecentStore(storage);
    const remembered = store.remember({
      path: note,
      fileName: "note.md",
      folderName: "root",
    });
    expect(remembered.ok).toBe(true);
    if (!remembered.ok) {
      return;
    }
    expect(store.list()[0]?.presence).toBe("found");
    expect(JSON.stringify(store.list())).not.toContain(root);
    rmSync(note);
    expect(store.list()[0]?.presence).toBe("absent");
    writeFileSync(note, "# Hi\n");
    const removed = store.remove(remembered.value.recentId);
    expect(removed).toEqual({ ok: true, value: undefined });
    expect(store.list()).toEqual([]);
    expect(existsSync(note)).toBe(true);
    const missing = store.resolve(remembered.value.recentId);
    expect(missing.ok).toBe(false);
    if (!missing.ok) {
      expect(missing.error.code).toBe("not_found");
    }
    const unknown = store.remove("absent");
    expect(unknown.ok).toBe(false);
    if (!unknown.ok) {
      expect(unknown.error.code).toBe("not_found");
    }
  });
});

function withStorage(run: (storage: AppStorage, root: string) => void): void {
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
    run(opened.value, root);
  } finally {
    opened.value.close();
    rmSync(root, { recursive: true, force: true });
  }
}
