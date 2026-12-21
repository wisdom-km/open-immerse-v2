import { expect, it } from "vitest";

import { computeFormulaDigest } from "@oi/feature-translation";
import type { TranslationStore } from "@oi/feature-translation";

import { createDocumentPipelineLock } from "../src/main/document-pipeline-lock.js";
import type { PageExtractor } from "../src/main/ingest-local-types.js";
import { createDesktopPageAdopter } from "../src/main/ingest-runtime.js";
import { createIngestHost } from "../src/main/ingest-wiring.js";
import { createTranslationHost } from "../src/main/translation-wiring.js";

const DOC = "doc-lock-1";
const REV = "rev-doc-lock-1-1";

it("rejects startDocument while retranslate holds the document lock", async () => {
  const lock = createDocumentPipelineLock();
  const adopter = adoptParagraph();
  const ingest = createIngestHost({
    storage: null,
    lock,
    deps: { adopter, ...happyRest() },
  });
  const gate = deferred();
  const translation = createTranslationHost({
    storage: null,
    adopter,
    lock,
    store: memoryStore(),
    retranslateBlock: gatedRetranslate(gate.promise),
  });
  const pending = translation.retranslate({
    documentId: DOC,
    revisionId: REV,
    sourceBlockId: "b1",
  });
  await waitFor(() => lock.current(DOC)?.kind === "retranslate");
  const held = lock.current(DOC);
  expect(held?.jobId).toMatch(/^retranslate-\d+$/);
  expect(await ingest.startDocument({ documentId: DOC, pageCount: 1 })).toEqual(
    {
      ok: false,
      error: { code: "rejected", retryable: false },
    },
  );
  expect(await ingest.cancelDocument({ jobId: held?.jobId ?? "" })).toEqual({
    ok: false,
    error: { code: "not_found", retryable: false },
  });
  expect(held?.abort.signal.aborted).toBe(false);
  expect(lock.current(DOC)?.kind).toBe("retranslate");
  gate.resolve();
  expect(await pending).toEqual({ ok: true, value: { version: 1 } });
  expect(lock.current(DOC)).toBeUndefined();
  expect(await ingest.startDocument({ documentId: DOC, pageCount: 1 })).toEqual(
    {
      ok: true,
      value: { jobId: "pipeline-1", reusedBlocks: 0, queuedBlocks: 0 },
    },
  );
  await ingest.whenIdle(DOC);
  expect(lock.current(DOC)).toBeUndefined();
});

it("keeps startDocument idempotent while a pipeline hold is active", async () => {
  const lock = createDocumentPipelineLock();
  const gate = deferred();
  const ingest = createIngestHost({
    storage: null,
    lock,
    deps: { extractor: slowExtractor(gate.promise), ...happyRest() },
  });
  const first = await ingest.startDocument({ documentId: DOC, pageCount: 1 });
  expect(first).toEqual({
    ok: true,
    value: { jobId: "pipeline-1", reusedBlocks: 0, queuedBlocks: 0 },
  });
  expect(lock.current(DOC)?.kind).toBe("pipeline");
  expect(await ingest.startDocument({ documentId: DOC, pageCount: 1 })).toEqual(
    first,
  );
  gate.resolve();
  await ingest.whenIdle(DOC);
});

function adoptParagraph() {
  const adopter = createDesktopPageAdopter();
  adopter.adoptRecognition({
    documentId: DOC,
    recognition: {
      page: 1,
      blocks: [
        {
          blockId: "b1",
          kind: "paragraph",
          text: "Hello.",
          latex: null,
          bbox: null,
        },
      ],
    },
    textLayer: { page: 1, textLayer: "none", glyphs: [] },
  });
  return adopter;
}

function happyRest() {
  return {
    recognizer: {
      recognize() {
        return Promise.resolve({
          ok: false as const,
          error: { code: "rejected" as const, retryable: false },
        });
      },
    },
    translator: {
      status() {
        return {
          ok: true as const,
          value: { complete: true, failed: false, retryable: false },
        };
      },
      translatePage() {
        return Promise.resolve({
          ok: true as const,
          value: { complete: true, failed: false, retryable: false },
        });
      },
    },
    egress: {
      check() {
        return Promise.resolve("allow" as const);
      },
    },
  };
}

function slowExtractor(wait: Promise<void>): PageExtractor {
  return {
    async extract(input) {
      await wait;
      return { ok: true, value: extracted(input.page) };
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
          text: "Hello.",
          bbox: { x: 0.1, y: 0.1, width: 0.4, height: 0.05 },
        },
      ],
    },
  };
}

function gatedRetranslate(wait: Promise<void>) {
  return async () => {
    await wait;
    return {
      ok: true as const,
      value: {
        block: {
          documentId: DOC,
          revisionId: REV,
          sourceBlockId: "b1",
          blockKind: "paragraph" as const,
          version: 1,
          status: "success" as const,
          failureKind: null,
          markdown: "你好。",
          crops: [],
          formatVersion: "oi-md/1" as const,
          model: { providerId: "p", modelId: "m" },
          targetLang: "zh-CN" as const,
          cacheKey: "cache-1",
          formulaDigest: computeFormulaDigest([]),
          check: { result: "passed" as const, codes: [] },
          updatedAt: "2026-12-21T00:00:00.000Z",
        } as never,
        reusedCache: false,
        requested: true,
      },
    };
  };
}

function memoryStore(): TranslationStore {
  return {
    readBlock() {
      return undefined;
    },
    listBlockVersions() {
      return [];
    },
    listRevisionBlocks() {
      return [];
    },
    writeBlock() {
      return undefined;
    },
    readCache() {
      return undefined;
    },
    writeCache() {
      return undefined;
    },
  };
}

function deferred(): { promise: Promise<void>; resolve: () => void } {
  let resolve = (): void => undefined;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

async function waitFor(predicate: () => boolean): Promise<void> {
  for (let i = 0; i < 50; i += 1) {
    if (predicate()) {
      return;
    }
    await new Promise((resolve) => {
      setTimeout(resolve, 10);
    });
  }
  throw new Error("timed out");
}
