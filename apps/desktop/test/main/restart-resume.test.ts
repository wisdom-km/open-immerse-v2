import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { openAppStorage, type AppStorage } from "@oi/platform-node";
import { expect, it, vi } from "vitest";

import { createAdoptedPageAdopter } from "../../src/main/adopted-page-adopter.js";
import { createDocumentPipelineLock } from "../../src/main/document-pipeline-lock.js";
import { createIngestReadingEvents } from "../../src/main/ingest-events-wiring.js";
import type {
  PageAdopter,
  PageExtractor,
  TranslationScheduler,
  WholePageRecognizer,
} from "../../src/main/ingest-local-types.js";
import { createIngestHost } from "../../src/main/ingest-wiring.js";
import { createPageFactsSqliteStore } from "../../src/main/page-facts-sqlite-store.js";
import {
  createReadingEvents,
  type ReadingEventTarget,
} from "../../src/main/reading-events.js";
import { createTranslationScheduler } from "../../src/main/translation-scheduler.js";
import { createFakeBudget, createMemoryStore } from "./provider-fakes.js";

const sent = vi.hoisted(() => ({
  calls: [] as Array<{ channel: string; payload: unknown }>,
}));

vi.mock("electron", () => {
  return {
    BrowserWindow: {
      getAllWindows() {
        return [fakeWindow()];
      },
    },
  };
});

const DOC = "doc-restart-1";
const DOC_HEX = "b".repeat(64);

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

it("keeps resume progress at completed pages and never emits 0 / 5", async () => {
  await withRoot(async (root) => {
    sent.calls = [];
    const first = openStorage(root);
    const seeded = createPageFactsSqliteStore(first);
    const firstAdopter = createAdoptedPageAdopter(first);
    const store = createMemoryStore();
    seedCompletedPages(seeded, [1, 2], DOC_HEX);
    seedAdoptedPages(firstAdopter, [1, 2], DOC_HEX);
    seedStoredTranslations(store, firstAdopter, [1, 2], DOC_HEX);
    first.close();

    const second = openStorage(root);
    const facts = createPageFactsSqliteStore(second);
    const adopter = createAdoptedPageAdopter(second);
    const lock = createDocumentPipelineLock();
    const extractor = recordingExtractor();
    const host = createIngestHost({
      storage: second,
      lock,
      recordedPageCount: () => 5,
      pageCountFor: () => 5,
      deps: {
        extractor,
        recognizer: fakeRecognizer(),
        adopter,
        translator: restartTranslator(adopter, store),
        facts,
        egress: {
          check() {
            return Promise.resolve("allow" as const);
          },
        },
        events: createIngestReadingEvents({
          events: createReadingEvents(),
          lock,
          pageCountOf: () => 5,
        }),
      },
    });
    expect(
      await host.startDocument({ documentId: DOC_HEX, pageCount: 5 }),
    ).toMatchObject({
      ok: true,
      value: { jobId: "pipeline-1" },
    });
    await host.whenIdle(DOC_HEX);
    expect(extractor.pages).toEqual([3, 4, 5]);
    const progress = progressPayloads();
    expect(progress.every((row) => row.done !== 0)).toBe(true);
    expect(progress[0]).toEqual(progressRow("recognize", 2));
    expect(recognizeDone(progress, 2)).toBe(true);
    expect(recognizeDone(progress, 3)).toBe(true);
    expect(recognizeDone(progress, 4)).toBe(true);
    expect(progress.at(-1)).toEqual(progressRow("translate", 5));
    expect(progress).toEqual([
      progressRow("recognize", 2),
      progressRow("recognize", 3),
      progressRow("translate", 2),
      progressRow("translate", 3),
      progressRow("recognize", 3),
      progressRow("recognize", 4),
      progressRow("translate", 3),
      progressRow("translate", 4),
      progressRow("recognize", 4),
      progressRow("recognize", 5),
      progressRow("translate", 4),
      progressRow("translate", 5),
    ]);
    host.close();
    second.close();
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
  documentId = DOC,
): void {
  for (const page of pages) {
    facts.writeExtracted(documentId, extracted(page));
    facts.writeRecognition(documentId, {
      page,
      blocks: [pageBlock(page)],
    });
    facts.markAdopted(documentId, page);
    facts.markTranslation(documentId, page, {
      complete: true,
      failed: false,
      retryable: false,
    });
  }
}

function seedAdoptedPages(
  adopter: PageAdopter,
  pages: readonly number[],
  documentId: string,
): void {
  for (const page of pages) {
    const adopted = adopter.adoptRecognition({
      documentId,
      recognition: { page, blocks: [pageBlock(page)] },
      textLayer: extracted(page).textLayer,
    });
    expect(adopted.ok).toBe(true);
  }
}

function seedStoredTranslations(
  store: ReturnType<typeof createMemoryStore>,
  adopter: PageAdopter,
  pages: readonly number[],
  documentId: string,
): void {
  for (const page of pages) {
    const adopted = adopter.readAdopted(documentId, page);
    expect(adopted.ok).toBe(true);
    if (!adopted.ok || adopted.value === null) {
      throw new Error("missing adopted page");
    }
    const block = adopted.value.blocks[0];
    if (block === undefined) {
      throw new Error("missing adopted block");
    }
    store.writeBlock({
      documentId,
      revisionId: adopted.value.revisionId,
      sourceBlockId: block.blockId,
      blockKind: "paragraph",
      version: 1,
      status: "success",
      failureKind: null,
      markdown: `译文-${String(page)}`,
      crops: [],
      formatVersion: "oi-md/1",
      model: { providerId: "openai", modelId: "gpt-6.3-astra" },
      targetLang: "zh-CN",
      cacheKey: `cache-${String(page)}`,
      formulaDigest: "d",
      check: { result: "passed", codes: [] },
      updatedAt: "2026-12-21T00:00:00.000Z",
    } as never);
  }
}

function restartTranslator(
  adopter: PageAdopter,
  store: ReturnType<typeof createMemoryStore>,
): TranslationScheduler {
  const scheduler = createTranslationScheduler({
    budget: createFakeBudget(),
    store,
    resolveTransport: () => ({ status: "unconfigured" }),
    adoptedBlocksOf(documentId, revisionId) {
      const listed = adopter.listAdopted(documentId);
      if (!listed.ok) {
        return undefined;
      }
      return listed.value.find((page) => page.revisionId === revisionId)
        ?.blocks;
    },
  });
  return {
    status(input) {
      return scheduler.status(input);
    },
    translatePage() {
      return Promise.resolve({
        ok: true,
        value: { complete: true, failed: false, retryable: false },
      });
    },
  };
}

function pageBlock(page: number) {
  return {
    blockId: `b${String(page)}`,
    kind: "paragraph" as const,
    text: `page-${String(page)}`,
    latex: null,
    bbox: { x: 0.1, y: 0.1, width: 0.4, height: 0.05 },
  };
}

function progressRow(step: "recognize" | "translate", done: number) {
  return {
    jobId: "pipeline-1",
    documentId: DOC_HEX,
    step,
    done,
    total: 5,
    unit: "pages",
  };
}

function recognizeDone(
  progress: readonly { step: string; done: number }[],
  done: number,
): boolean {
  return progress.some((row) => row.step === "recognize" && row.done === done);
}

function progressPayloads(): Array<{
  jobId: string;
  documentId: string;
  step: string;
  done: number;
  total: number;
  unit: string;
}> {
  return sent.calls
    .filter((call) => call.channel === "translation.onProgress")
    .map((call) => call.payload)
    .filter(isProgress);
}

function isProgress(payload: unknown): payload is {
  jobId: string;
  documentId: string;
  step: string;
  done: number;
  total: number;
  unit: string;
} {
  return (
    typeof payload === "object" &&
    payload !== null &&
    "step" in payload &&
    "done" in payload
  );
}

function fakeWindow(): ReadingEventTarget {
  return {
    isDestroyed: () => false,
    webContents: {
      isDestroyed: () => false,
      isLoading: () => false,
      send(channel: string, payload: unknown) {
        sent.calls.push({ channel, payload });
      },
    },
  };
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
          blocks: [pageBlock(input.pageImage.page)],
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
