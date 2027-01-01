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
  applyTermExtractionMigrations,
  termExtractionMigrationsDirectory,
} from "../../src/adapters/apply-term-migrations.js";
import { createSqliteTermStore } from "../../src/adapters/sqlite-term-store.js";
import { createFixedClock } from "../../src/testing/index.js";

it("applies tx_ migrations idempotently and persists terms and glossary", () => {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-term-extraction-"));
  try {
    const first = openTerms(root);
    applyTermExtractionMigrations(first);
    const tables = first.queryAll(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name LIKE 'tx_%' ORDER BY name",
    );
    expect(tables.map((row) => row.name)).toEqual([
      "tx_always_vendors",
      "tx_completed_pages",
      "tx_doc_terms",
      "tx_documents",
      "tx_glossary_document",
      "tx_glossary_library",
    ]);
    const store = createSqliteTermStore(first, createFixedClock());
    store.writeDocument({
      documentId: "doc-1",
      status: "ready",
      jobId: null,
      pagesDone: 1,
      pagesTotal: 1,
      spent: 8,
      failureKind: null,
      extractorVersion: "oi-terms/1",
      consent: "once",
      completedPages: [1],
      terms: [
        {
          termId: "t_1",
          surface: "attention",
          variants: [],
          translation: "注意力",
          keepOriginal: false,
          firstOccurrence: { page: 1, blockId: "b1", sourceBlockId: "sb1" },
          occurrences: 1,
          inGlossary: false,
          domain: null,
        },
      ],
    });
    expect(
      store.insertLibraryGlossary({ source: "attention", target: "注意力" }),
    ).toBe(true);
    expect(
      store.insertLibraryGlossary({
        source: "Attention",
        target: "注意力机制",
      }),
    ).toBe(false);
    expect(store.readLibraryGlossary("attention")?.target).toBe("注意力");
    first.close();

    const second = openTerms(root);
    const reopened = createSqliteTermStore(second, createFixedClock());
    expect(reopened.readDocument("doc-1")?.terms[0]?.surface).toBe("attention");
    expect(reopened.listLibraryGlossary()).toEqual([
      { source: "attention", target: "注意力" },
    ]);
    second.close();
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

function openTerms(root: string): AppStorage {
  const migrations = readSliceMigrations(
    "term-extraction",
    termExtractionMigrationsDirectory(),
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
