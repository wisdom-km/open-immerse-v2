import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { openAppStorage, type AppStorage } from "@oi/platform-node";
import { expect, it } from "vitest";

import type {
  PageExtractor,
  TranslationScheduler,
  WholePageRecognizer,
} from "../../src/main/ingest-local-types.js";
import { createIngestHost } from "../../src/main/ingest-wiring.js";
import { createPageFactsSqliteStore } from "../../src/main/page-facts-sqlite-store.js";

const DOC = "doc-restart-1";

it("resumes a 2/5 document after restart and re-extracts the interrupted page", async () => {
  await withRoot(async (root) => {
    const first = openStorage(root);
    const seeded = createPageFactsSqliteStore(first);
    seedCompletedPages(seeded, [1, 2]);
    expect(seeded.writeExtracted(DOC, extracted(3)).ok).toBe(true);
    expect(seeded.read(DOC, 3)).toMatchObject({
      ok: true,
      value: { extracted: true, recognized: false, adopted: false },
    });
    first.close();

    const second = openStorage(root);
    const facts = createPageFactsSqliteStore(second);
    expect(facts.read(DOC, 3)).toMatchObject({
      ok: true,
      value: { extracted: false, recognized: false, adopted: false },
    });
    const extractor = recordingExtractor();
    let preflightCalls = 0;
    const host = createIngestHost({
      storage: second,
      recordedPageCount: () => 5,
      pageCountFor: () => 5,
      preflight: () => {
        preflightCalls += 1;
        return Promise.resolve(undefined);
      },
      deps: { ...happyDeps(extractor), facts },
    });
    const started = await host.startDocument({ documentId: DOC });
    expect(started).toMatchObject({
      ok: true,
      value: { jobId: "pipeline-1" },
    });
    await host.whenIdle(DOC);
    expect(preflightCalls).toBe(1);
    expect(extractor.pages).toEqual([3, 4, 5]);
    for (const page of [1, 2, 3, 4, 5]) {
      expect(facts.read(DOC, page)).toMatchObject({
        ok: true,
        value: { adopted: true, translationComplete: true },
      });
    }
    host.close();
    second.close();
  });
});

it("re-extracts an interrupted page after dropDocument clears page images", async () => {
  await withRoot(async (root) => {
    const storage = openStorage(root);
    const facts = createPageFactsSqliteStore(storage);
    expect(facts.writeExtracted(DOC, extracted(1)).ok).toBe(true);
    facts.dropDocument(DOC);
    expect(facts.read(DOC, 1)).toMatchObject({
      ok: true,
      value: { extracted: false, recognized: false, adopted: false },
    });
    const extractor = recordingExtractor();
    const host = createIngestHost({
      storage,
      recordedPageCount: () => 1,
      pageCountFor: () => 1,
      deps: { ...happyDeps(extractor), facts },
    });
    expect(await host.startDocument({ documentId: DOC })).toMatchObject({
      ok: true,
      value: { jobId: "pipeline-1" },
    });
    await host.whenIdle(DOC);
    expect(extractor.pages).toEqual([1]);
    expect(facts.read(DOC, 1)).toMatchObject({
      ok: true,
      value: { adopted: true, translationComplete: true },
    });
    host.close();
    storage.close();
  });
});

it("does not short-circuit a 2/5 document when remaining pages are unfinished", async () => {
  await withRoot(async (root) => {
    const storage = openStorage(root);
    const facts = createPageFactsSqliteStore(storage);
    seedCompletedPages(facts, [1, 2]);
    let preflightCalls = 0;
    const extractor = recordingExtractor();
    const host = createIngestHost({
      storage,
      recordedPageCount: () => 5,
      pageCountFor: () => 5,
      preflight: () => {
        preflightCalls += 1;
        return Promise.resolve({
          ok: false,
          error: { code: "budget_exhausted", retryable: false },
        });
      },
      deps: { ...happyDeps(extractor), facts },
    });
    expect(await host.startDocument({ documentId: DOC })).toEqual({
      ok: false,
      error: { code: "budget_exhausted", retryable: false },
    });
    expect(preflightCalls).toBe(1);
    expect(extractor.pages).toEqual([]);
    host.close();
    storage.close();
  });
});

function seedCompletedPages(
  facts: ReturnType<typeof createPageFactsSqliteStore>,
  pages: readonly number[],
): void {
  for (const page of pages) {
    facts.writeExtracted(DOC, extracted(page));
    facts.writeRecognition(DOC, {
      page,
      blocks: [
        {
          blockId: `b${String(page)}`,
          kind: "paragraph",
          text: `page-${String(page)}`,
          latex: null,
          bbox: { x: 0.1, y: 0.1, width: 0.4, height: 0.05 },
        },
      ],
    });
    facts.markAdopted(DOC, page);
    facts.markTranslation(DOC, page, {
      complete: true,
      failed: false,
      retryable: false,
    });
  }
}

function happyDeps(extractor: PageExtractor) {
  return {
    extractor,
    recognizer: fakeRecognizer(),
    translator: fakeTranslator(),
    egress: {
      check() {
        return Promise.resolve("allow" as const);
      },
    },
  };
}

function recordingExtractor(): PageExtractor & { pages: number[] } {
  const extractor = {
    pages: [] as number[],
    extract(input: { documentId: string; page: number }) {
      extractor.pages.push(input.page);
      return Promise.resolve({
        ok: true as const,
        value: extracted(input.page),
      });
    },
  };
  return extractor;
}

function fakeRecognizer(): WholePageRecognizer {
  return {
    recognize(input) {
      return Promise.resolve({
        ok: true,
        value: {
          page: input.pageImage.page,
          blocks: [
            {
              blockId: `b${String(input.pageImage.page)}`,
              kind: "paragraph",
              text: `page-${String(input.pageImage.page)}`,
              latex: null,
              bbox: { x: 0.1, y: 0.1, width: 0.4, height: 0.05 },
            },
          ],
        },
      });
    },
  };
}

function fakeTranslator(): TranslationScheduler {
  return {
    status() {
      return {
        ok: true,
        value: { complete: false, failed: false, retryable: true },
      };
    },
    translatePage() {
      return Promise.resolve({
        ok: true,
        value: { complete: true, failed: false, retryable: false },
      });
    },
  };
}

function extracted(page: number) {
  return {
    page,
    image: {
      page,
      mimeType: "image/png" as const,
      bytes: Uint8Array.from([page]),
    },
    textLayer: {
      page,
      textLayer: "trusted" as const,
      glyphs: [
        {
          text: `page-${String(page)}`,
          bbox: { x: 0.1, y: 0.1, width: 0.4, height: 0.05 },
        },
      ],
    },
  };
}

async function withRoot(run: (root: string) => Promise<void>): Promise<void> {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-resume-"));
  try {
    await run(root);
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
