import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { openAppStorage, type AppStorage } from "@oi/platform-node";
import { describe, expect, it } from "vitest";

import * as adapters from "@oi/feature-document/adapters";

const DOCUMENT_ID = "doc-adapters";

describe("@oi/feature-document/adapters", () => {
  it("exports sqlite repository and migration entry points", () => {
    expect(Object.keys(adapters).sort()).toEqual([
      "applyDocumentMigrations",
      "createSqliteDocumentRepository",
      "documentMigrationSql",
      "documentMigrationsDirectory",
    ]);
    expect(adapters.documentMigrationSql()).toContain("doc_adopted_blocks");
    expect(adapters.documentMigrationsDirectory()).toContain("migrations");
  });

  it("applies 0001_doc_adopted_blocks.sql and round-trips adopted pages", () => {
    withStorage((storage) => {
      adapters.applyDocumentMigrations(storage);
      const tables = storage.queryAll(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name LIKE 'doc_%' ORDER BY name",
      );
      expect(tables.map((row) => row.name)).toEqual([
        "doc_adopted_blocks",
        "doc_adopted_pages",
      ]);
      const repository = adapters.createSqliteDocumentRepository(storage);
      const written = repository.writeAdoptedPage({
        documentId: DOCUMENT_ID,
        page: 1,
        revisionId: "rev-1",
        contentDigest: "digest-1",
        blocks: [
          {
            blockId: "b-1",
            kind: "paragraph",
            text: "Hello world",
            latex: null,
            bbox: { x: 0.1, y: 0.2, width: 0.3, height: 0.06 },
            alignedBBox: { x: 0.12, y: 0.21, width: 0.2, height: 0.03 },
            alignment: "aligned",
          },
        ],
      });
      expect(written.ok).toBe(true);
      const loaded = repository.readAdoptedPage(DOCUMENT_ID, 1);
      expect(loaded.ok && loaded.value?.blocks[0]?.text).toBe("Hello world");
    });
  });
});

function withStorage(run: (storage: AppStorage) => void): void {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-document-adapters-"));
  const opened = openAppStorage({
    dataRoot: root,
    clock: { nowMs: () => 1_700_000_000_000 },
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
