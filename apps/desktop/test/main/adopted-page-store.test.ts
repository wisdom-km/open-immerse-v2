import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { applyDocumentMigrations } from "@oi/feature-document/adapters";
import { openAppStorage, type AppStorage } from "@oi/platform-node";
import { describe, expect, it } from "vitest";

import { createAdoptedPageStore } from "../../src/main/adopted-page-store.js";

const DOCUMENT_ID = "doc-adopted";

describe("adopted page store", () => {
  it("creates doc_ tables on first init", () => {
    withRoot((root) => {
      const storage = openStorage(root);
      createAdoptedPageStore(storage);
      expect(documentTables(storage)).toEqual([
        "doc_adopted_blocks",
        "doc_adopted_pages",
      ]);
      storage.close();
    });
  });

  it("stays safe when initialized twice and after restart", () => {
    withRoot((root) => {
      const first = openStorage(root);
      createAdoptedPageStore(first);
      createAdoptedPageStore(first);
      first.close();
      const second = openStorage(root);
      expect(() => createAdoptedPageStore(second)).not.toThrow();
      expect(() => {
        applyDocumentMigrations(second);
      }).toThrow(/database request failed/);
      second.close();
    });
  });

  it("writes, reads, and replaces a page revision without leftover blocks", () => {
    withRoot((root) => {
      const storage = openStorage(root);
      const store = createAdoptedPageStore(storage);
      expect(
        store.writeAdoptedPage(pageRecord("rev-1", ["b-1", "b-2"])).ok,
      ).toBe(true);
      const loaded = store.readAdoptedPage(DOCUMENT_ID, 1);
      expect(loaded.ok && loaded.value?.revisionId).toBe("rev-1");
      expect(
        loaded.ok && loaded.value?.blocks.map((block) => block.blockId),
      ).toEqual(["b-1", "b-2"]);
      expect(store.writeAdoptedPage(pageRecord("rev-2", ["b-3"])).ok).toBe(
        true,
      );
      const replaced = store.readAdoptedPage(DOCUMENT_ID, 1);
      expect(replaced.ok && replaced.value?.revisionId).toBe("rev-2");
      expect(
        replaced.ok && replaced.value?.blocks.map((block) => block.blockId),
      ).toEqual(["b-3"]);
      const leftover = storage.query(
        "SELECT COUNT(*) AS n FROM doc_adopted_blocks WHERE document_id = ? AND page = ?",
        [DOCUMENT_ID, 1],
      );
      expect(leftover?.n).toBe(1);
      const listed = store.listAdoptedPages(DOCUMENT_ID);
      expect(listed.ok && listed.value).toHaveLength(1);
      storage.close();
    });
  });

  it("does not persist rendered page image bytes", () => {
    withRoot((root) => {
      const storage = openStorage(root);
      const store = createAdoptedPageStore(storage);
      store.writeAdoptedPage(pageRecord("rev-1", ["b-1"]));
      const columns = storage.queryAll("PRAGMA table_info(doc_adopted_pages)");
      const blockColumns = storage.queryAll(
        "PRAGMA table_info(doc_adopted_blocks)",
      );
      const names = [...columns, ...blockColumns].map((row) => row.name);
      expect(names.some((name) => String(name).includes("image"))).toBe(false);
      storage.close();
    });
  });
});

function pageRecord(revisionId: string, blockIds: readonly string[]) {
  return {
    documentId: DOCUMENT_ID,
    page: 1,
    revisionId,
    contentDigest: `digest-${revisionId}`,
    blocks: blockIds.map((blockId) => ({
      blockId,
      kind: "paragraph" as const,
      text: blockId,
      latex: null,
      bbox: { x: 0.1, y: 0.2, width: 0.3, height: 0.06 },
      alignedBBox: { x: 0.12, y: 0.21, width: 0.2, height: 0.03 },
      alignment: "aligned" as const,
    })),
  };
}

function documentTables(storage: AppStorage): unknown[] {
  return storage
    .queryAll(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name LIKE 'doc_%' ORDER BY name",
    )
    .map((row) => row.name);
}

function withRoot(run: (root: string) => void): void {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-adopted-"));
  try {
    run(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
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
