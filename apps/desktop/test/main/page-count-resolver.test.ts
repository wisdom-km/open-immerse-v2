import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { openAppStorage, type AppStorage } from "@oi/platform-node";
import { expect, it } from "vitest";

import type { ExtractedPage } from "../../src/main/ingest-local-types.js";
import { createPageCountResolver } from "../../src/main/page-count-resolver.js";
import { createPageFactsSqliteStore } from "../../src/main/page-facts-sqlite-store.js";

const DOC = "doc-pages";

it("persists the real page count and ignores adopted or facts maxima", async () => {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-page-count-"));
  try {
    const firstStorage = openStorage(root);
    writePartialFacts(firstStorage);
    const first = createPageCountResolver({
      storage: firstStorage,
      extractor: rejectingExtractor(),
    });
    first.remember(DOC, 5);
    expect(first.recorded(DOC)).toBe(5);
    firstStorage.close();
    const restarted = openStorage(root);
    const second = createPageCountResolver({
      storage: restarted,
      extractor: rejectingExtractor(),
    });
    expect(second.recorded(DOC)).toBe(5);
    expect(await second.resolve(DOC)).toBe(5);
    restarted.close();
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

it("re-extracts page 1 after restart when only partial page facts exist", async () => {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-page-count-facts-"));
  try {
    const storage = openStorage(root);
    writePartialFacts(storage);
    const extracted: number[] = [];
    const resolver = createPageCountResolver({
      storage,
      extractor: {
        extract(input) {
          extracted.push(input.page);
          resolver.remember(input.documentId, 5);
          return Promise.resolve({
            ok: true as const,
            value: extractedPage(input.page),
          });
        },
      },
    });
    expect(resolver.recorded(DOC)).toBeUndefined();
    expect(await resolver.resolve(DOC)).toBe(5);
    expect(extracted).toEqual([1]);
    expect(await resolver.resolve(DOC)).toBe(5);
    expect(extracted).toEqual([1]);
    storage.close();
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

function writePartialFacts(storage: AppStorage): void {
  const facts = createPageFactsSqliteStore(storage);
  expect(facts.writeExtracted(DOC, extractedPage(2)).ok).toBe(true);
}

function extractedPage(page: number): ExtractedPage {
  return {
    page,
    image: {
      page,
      mimeType: "image/png",
      bytes: Uint8Array.from([1]),
    },
    textLayer: {
      page,
      textLayer: "trusted",
      glyphs: [],
    },
  };
}

function rejectingExtractor() {
  return {
    extract() {
      return Promise.resolve({
        ok: false as const,
        error: { code: "rejected" as const, retryable: false },
      });
    },
  };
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
