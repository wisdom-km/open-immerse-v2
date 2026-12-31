import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { openAppStorage, type AppStorage } from "@oi/platform-node";
import { describe, expect, it } from "vitest";

import type { ExtractedPage } from "../../src/main/ingest-local-types.js";
import { createPageFactsSqliteStore } from "../../src/main/page-facts-sqlite-store.js";

const DOCUMENT_ID = "doc-facts";

describe("page facts sqlite store", () => {
  it("creates the facts table on first init and stays idempotent", () => {
    withRoot((root) => {
      const first = openStorage(root);
      createPageFactsSqliteStore(first);
      createPageFactsSqliteStore(first);
      expect(tableNames(first)).toContain("ing_page_facts");
      first.close();
      const second = openStorage(root);
      expect(() => createPageFactsSqliteStore(second)).not.toThrow();
      second.close();
    });
  });

  it("persists page work state and restores it after restart", () => {
    withRoot((root) => {
      const first = openStorage(root);
      const store = createPageFactsSqliteStore(first);
      expect(store.writeExtracted(DOCUMENT_ID, extractedPage()).ok).toBe(true);
      expect(
        store.writeRecognition(DOCUMENT_ID, {
          page: 1,
          blocks: [
            {
              blockId: "b-1",
              kind: "paragraph",
              text: "Hello",
              latex: null,
              bbox: { x: 0.1, y: 0.2, width: 0.3, height: 0.06 },
            },
          ],
        }).ok,
      ).toBe(true);
      expect(store.readExtracted(DOCUMENT_ID, 1).ok).toBe(true);
      const kept = store.readExtracted(DOCUMENT_ID, 1);
      expect(kept.ok && kept.value?.image.bytes.byteLength).toBeGreaterThan(0);
      expect(store.markAdopted(DOCUMENT_ID, 1).ok).toBe(true);
      expect(store.readExtracted(DOCUMENT_ID, 1)).toEqual({
        ok: true,
        value: null,
      });
      expect(
        store.markTranslation(DOCUMENT_ID, 1, {
          complete: true,
          failed: false,
          retryable: false,
        }).ok,
      ).toBe(true);
      first.close();

      const second = openStorage(root);
      const restored = createPageFactsSqliteStore(second);
      expect(restored.read(DOCUMENT_ID, 1)).toEqual({
        ok: true,
        value: {
          page: 1,
          extracted: true,
          textLayer: "trusted",
          recognized: true,
          adopted: true,
          translationComplete: true,
          recognitionFailed: false,
          recognitionRetryable: false,
          translationFailed: false,
          translationRetryable: false,
        },
      });
      const recognition = restored.readRecognition(DOCUMENT_ID, 1);
      expect(recognition.ok && recognition.value?.blocks[0]?.text).toBe(
        "Hello",
      );
      expect(restored.readExtracted(DOCUMENT_ID, 1)).toEqual({
        ok: true,
        value: null,
      });
      second.close();
    });
  });

  it("resets unfinished extracted facts after restart when page images are gone", () => {
    withRoot((root) => {
      const first = openStorage(root);
      const store = createPageFactsSqliteStore(first);
      expect(store.writeExtracted(DOCUMENT_ID, extractedPage()).ok).toBe(true);
      expect(store.read(DOCUMENT_ID, 1)).toMatchObject({
        ok: true,
        value: { extracted: true, recognized: false, adopted: false },
      });
      first.close();

      const second = openStorage(root);
      const restored = createPageFactsSqliteStore(second);
      expect(restored.read(DOCUMENT_ID, 1)).toMatchObject({
        ok: true,
        value: { extracted: false, recognized: false, adopted: false },
      });
      expect(restored.readExtracted(DOCUMENT_ID, 1)).toEqual({
        ok: true,
        value: null,
      });
      second.close();
    });
  });

  it("keeps page image bytes in memory only", () => {
    withRoot((root) => {
      const storage = openStorage(root);
      const store = createPageFactsSqliteStore(storage);
      const extracted = extractedPage();
      store.writeExtracted(DOCUMENT_ID, extracted);
      const loaded = store.readExtracted(DOCUMENT_ID, 1);
      expect(loaded.ok && loaded.value?.image.bytes).toEqual(
        extracted.image.bytes,
      );
      const columns = storage
        .queryAll("PRAGMA table_info(ing_page_facts)")
        .map((row) => String(row.name));
      expect(columns.some((name) => name.includes("image"))).toBe(false);
      store.markRecognitionFailure(DOCUMENT_ID, 1, true);
      expect(store.readExtracted(DOCUMENT_ID, 1)).toEqual({
        ok: true,
        value: null,
      });
      store.writeExtracted(DOCUMENT_ID, extracted);
      store.dropDocument(DOCUMENT_ID);
      expect(store.readExtracted(DOCUMENT_ID, 1)).toEqual({
        ok: true,
        value: null,
      });
      expect(store.read(DOCUMENT_ID, 1)).toMatchObject({
        ok: true,
        value: { extracted: false, recognized: false, adopted: false },
      });
      store.writeExtracted(DOCUMENT_ID, extracted);
      store.dropAll();
      expect(store.readExtracted(DOCUMENT_ID, 1)).toEqual({
        ok: true,
        value: null,
      });
      expect(store.read(DOCUMENT_ID, 1)).toMatchObject({
        ok: true,
        value: { extracted: false },
      });
      const payload = storage.query(
        "SELECT text_layer_json AS payload FROM ing_page_facts WHERE document_id = ?",
        [DOCUMENT_ID],
      );
      expect(String(payload?.payload)).not.toContain("png-bytes");
      storage.close();
    });
  });
});

function extractedPage(): ExtractedPage {
  return {
    page: 1,
    image: {
      page: 1,
      mimeType: "image/png",
      bytes: new TextEncoder().encode("png-bytes"),
    },
    textLayer: {
      page: 1,
      textLayer: "trusted",
      glyphs: [
        {
          text: "Hello",
          bbox: { x: 0.12, y: 0.21, width: 0.2, height: 0.03 },
        },
      ],
    },
  };
}

function tableNames(storage: AppStorage): unknown[] {
  return storage
    .queryAll(
      "SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name",
    )
    .map((row) => row.name);
}

function withRoot(run: (root: string) => void): void {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-facts-"));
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
