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
  applyTranslationMigrations,
  translationMigrationsDirectory,
} from "../../src/adapters/apply-translation-migrations.js";
import { createSqliteTranslationStore } from "../../src/adapters/sqlite-translation-store.js";

it("applies tr_ migrations idempotently and persists blocks and cache", () => {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-translation-"));
  try {
    const first = openTranslation(root);
    applyTranslationMigrations(first);
    const tables = first.queryAll(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name LIKE 'tr_%' ORDER BY name",
    );
    expect(tables.map((row) => row.name)).toEqual(["tr_blocks", "tr_cache"]);
    const store = createSqliteTranslationStore(first);
    store.writeBlock(sampleBlock());
    store.writeCache({
      cacheKey: "cache-1",
      markdown: "你好。",
      crops: [],
      check: { result: "passed", codes: [] },
      model: { providerId: "openai", modelId: "gpt-6.3-astra" },
      createdAt: "2026-12-20T12:00:00.000Z",
    });
    first.close();

    const second = openTranslation(root);
    const reopened = createSqliteTranslationStore(second);
    expect(reopened.readBlock("doc-1", "rev-1", "b-1", 1)?.markdown).toBe(
      "你好。",
    );
    expect(reopened.readCache("cache-1")?.markdown).toBe("你好。");
    second.close();
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

function openTranslation(root: string): AppStorage {
  const migrations = readSliceMigrations(
    "translation",
    translationMigrationsDirectory(),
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
  return opened.value;
}

function sampleBlock() {
  return {
    documentId: "doc-1" as never,
    revisionId: "rev-1" as never,
    sourceBlockId: "b-1" as never,
    blockKind: "paragraph" as const,
    version: 1,
    status: "success" as const,
    failureKind: null,
    markdown: "你好。",
    crops: [],
    formatVersion: "oi-md/1" as const,
    model: { providerId: "openai", modelId: "gpt-6.3-astra" },
    targetLang: "zh-CN" as const,
    cacheKey: "cache-1",
    formulaDigest: "digest-1",
    check: { result: "passed" as const, codes: [] },
    updatedAt: "2026-12-20T12:00:00.000Z",
  };
}
