import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import type { StoredTranslationBlock } from "@oi/contracts";
import {
  openAppStorage,
  readSliceMigrations,
  type AppStorage,
} from "@oi/platform-node";
import { expect, it } from "vitest";

import { createGetBlocks } from "../../src/index.js";
import {
  applyTranslationMigrations,
  translationMigrationsDirectory,
} from "../../src/adapters/apply-translation-migrations.js";
import { createSqliteTranslationStore } from "../../src/adapters/sqlite-translation-store.js";
import { createFakeMarkdownRenderer } from "../../src/testing/index.js";

it("reads sqlite versions and keeps the previous translation after a failed retranslate", () => {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-get-blocks-"));
  try {
    const storage = openTranslation(root);
    applyTranslationMigrations(storage);
    const store = createSqliteTranslationStore(storage);
    store.writeBlock(block({ markdown: "上一版。" }));
    store.writeBlock(
      block({
        version: 2,
        status: "failed",
        failureKind: "model_error",
        markdown: null,
      }),
    );
    const getBlocks = createGetBlocks({
      store,
      markdown: createFakeMarkdownRenderer(),
    });
    const result = getBlocks({
      documentId: "doc-1",
      revisionId: "rev-1",
      currentRevisionId: "rev-1",
      currentBlocks: [
        { sourceBlockId: "b-1", formulaDigest: "digest-1", formulas: [] },
      ],
    });
    expect(result.ok && result.value[0]?.display).toBe("previous_with_failure");
    expect(result.ok && result.value[0]?.shown?.markdown).toBe("上一版。");
    expect(result.ok && result.value[0]?.latest.failureKind).toBe(
      "model_error",
    );
    storage.close();
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

it("returns pending from sqlite when formulaDigest no longer matches", () => {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-get-blocks-"));
  try {
    const storage = openTranslation(root);
    applyTranslationMigrations(storage);
    const store = createSqliteTranslationStore(storage);
    store.writeBlock(block({ formulaDigest: "stored" }));
    const getBlocks = createGetBlocks({
      store,
      markdown: createFakeMarkdownRenderer(),
    });
    const result = getBlocks({
      documentId: "doc-1",
      revisionId: "rev-1",
      currentRevisionId: "rev-1",
      currentBlocks: [
        { sourceBlockId: "b-1", formulaDigest: "current", formulas: [] },
      ],
    });
    expect(result.ok && result.value[0]?.display).toBe("pending");
    expect(result.ok && result.value[0]?.shown).toBeNull();
    expect(result.ok && result.value[0]?.doc).toBeNull();
    storage.close();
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

function block(
  overrides: Partial<StoredTranslationBlock> = {},
): StoredTranslationBlock {
  return {
    documentId: "doc-1" as never,
    revisionId: "rev-1" as never,
    sourceBlockId: "b-1" as never,
    blockKind: "paragraph",
    version: 1,
    status: "success",
    failureKind: null,
    markdown: "你好。",
    crops: [],
    formatVersion: "oi-md/1",
    model: { providerId: "openai", modelId: "gpt-6.3-astra" },
    targetLang: "zh-CN",
    cacheKey: "cache-1",
    formulaDigest: "digest-1",
    check: { result: "passed", codes: [] },
    updatedAt: "2026-12-20T12:00:00.000Z",
    ...overrides,
  };
}
