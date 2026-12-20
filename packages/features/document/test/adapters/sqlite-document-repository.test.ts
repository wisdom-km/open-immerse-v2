import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import {
  openAppStorage,
  readSliceMigrations,
  type AppStorage,
} from "@oi/platform-node";

import { createSqliteDocumentRepository } from "../../src/adapters/sqlite-document-repository.js";
import {
  createAdoptPage,
  createGetAdoptedPage,
  createListAdoptedPages,
} from "../../src/index.js";

const DOCUMENT_ID = "doc-sqlite";

describe("sqlite document repository", () => {
  it("applies doc_ migrations and round-trips adopted blocks", () => {
    withDocument((storage) => {
      const tables = storage.queryAll(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name LIKE 'doc_%' ORDER BY name",
      );
      expect(tables.map((row) => row.name)).toEqual([
        "doc_adopted_blocks",
        "doc_adopted_pages",
      ]);
      const repository = createSqliteDocumentRepository(storage);
      const adopted = createAdoptPage(repository)({
        documentId: DOCUMENT_ID,
        recognition: {
          page: 1,
          blocks: [
            {
              blockId: "provider",
              kind: "paragraph",
              text: "Hello world",
              latex: null,
              bbox: { x: 0.1, y: 0.2, width: 0.3, height: 0.06 },
            },
          ],
        },
        textLayer: {
          page: 1,
          textLayer: "trusted",
          glyphs: [
            {
              text: "Hello world",
              bbox: { x: 0.12, y: 0.21, width: 0.2, height: 0.03 },
            },
          ],
        },
      });
      expect(adopted.ok).toBe(true);
      const loaded = createGetAdoptedPage(repository)({
        documentId: DOCUMENT_ID,
        page: 1,
      });
      expect(loaded.ok && loaded.value.blocks[0]?.alignment).toBe("aligned");
      expect(loaded.ok && loaded.value.blocks[0]?.text).toBe("Hello world");
    });
  });

  it("rewrites the same page idempotently and lists by documentId", () => {
    withDocument((storage) => {
      const repository = createSqliteDocumentRepository(storage);
      const adopt = createAdoptPage(repository);
      const input = {
        documentId: DOCUMENT_ID,
        recognition: {
          page: 1,
          blocks: [
            {
              blockId: "provider",
              kind: "heading" as const,
              text: "Title",
              latex: null,
              bbox: { x: 0.1, y: 0.1, width: 0.4, height: 0.05 },
            },
          ],
        },
        textLayer: {
          page: 1,
          textLayer: "trusted" as const,
          glyphs: [
            {
              text: "Title",
              bbox: { x: 0.11, y: 0.11, width: 0.2, height: 0.03 },
            },
          ],
        },
      };
      const first = adopt(input);
      const second = adopt(input);
      expect(first.ok && second.ok && first.value.revisionId).toBe(
        second.ok ? second.value.revisionId : "",
      );
      const count = storage.query(
        "SELECT COUNT(*) AS n FROM doc_adopted_blocks WHERE document_id = ?",
        [DOCUMENT_ID],
      );
      expect(count?.n).toBe(1);
      const listed = createListAdoptedPages(repository)({
        documentId: DOCUMENT_ID,
      });
      expect(listed.ok && listed.value).toHaveLength(1);
    });
  });
});

function withDocument(run: (storage: AppStorage) => void): void {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-document-"));
  const storage = openDocument(root);
  try {
    run(storage);
  } finally {
    storage.close();
    rmSync(root, { recursive: true, force: true });
  }
}

function openDocument(root: string): AppStorage {
  const migrations = readSliceMigrations(
    "document",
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
  return opened.value;
}
