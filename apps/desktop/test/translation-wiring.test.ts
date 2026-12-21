import { expect, it } from "vitest";

import { createDesktopPageAdopter } from "../src/main/ingest-runtime.js";
import { createDocumentPipelineLock } from "../src/main/document-pipeline-lock.js";
import { readCurrentBlocks } from "../src/main/translation-current-blocks.js";
import { createTranslationHost } from "../src/main/translation-wiring.js";
import { computeFormulaDigest } from "@oi/feature-translation";
import type { TranslationStore } from "@oi/feature-translation";

const DOC = "doc-tr-1";
const REV = "rev-doc-tr-1-1";

it("reads current adopted blocks and renders shown markdown", () => {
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
          bbox: { x: 0.1, y: 0.1, width: 0.4, height: 0.05 },
        },
      ],
    },
    textLayer: {
      page: 1,
      textLayer: "trusted",
      glyphs: [],
    },
  });
  const view = readCurrentBlocks(adopter, DOC, REV);
  expect(view.currentRevisionId).toBe(REV);
  expect(view.currentBlocks).toEqual([
    {
      sourceBlockId: "b1",
      formulaDigest: computeFormulaDigest([]),
      formulas: [],
    },
  ]);
  const store = memoryStore();
  store.writeBlock(
    successBlock(
      view.currentBlocks[0]?.formulaDigest ?? "",
    ) as unknown as Parameters<TranslationStore["writeBlock"]>[0],
  );
  const host = createTranslationHost({
    storage: null,
    adopter,
    lock: createDocumentPipelineLock(),
    store,
  });
  const missing = host.readBlocks({ documentId: DOC, revisionId: "rev-old" });
  expect(missing).toEqual({
    ok: false,
    error: {
      code: "revision_stale",
      retryable: false,
      detail: { currentRevisionId: REV },
    },
  });
  const result = host.readBlocks({ documentId: DOC, revisionId: REV });
  expect(result).toMatchObject({ ok: true });
  if (!isOk(result)) {
    return;
  }
  expect(result.value).toHaveLength(1);
  const block = result.value[0] as {
    display: string;
    shown: { markdown: string } | null;
    doc: { fileId: null; blocks: Array<{ t: string }> } | null;
  };
  expect(block.display).toBe("current");
  expect(block.shown?.markdown).toBe("你好。");
  expect(block.doc?.fileId).toBeNull();
  expect(block.doc?.blocks[0]?.t).toBe("paragraph");
});

it("returns not_found when the document has no adopted pages", () => {
  const host = createTranslationHost({
    storage: null,
    adopter: createDesktopPageAdopter(),
    lock: createDocumentPipelineLock(),
    store: memoryStore(),
  });
  expect(host.readBlocks({ documentId: DOC, revisionId: REV })).toEqual({
    ok: false,
    error: { code: "not_found", retryable: false },
  });
});

it("returns provider_not_configured when retranslate has no provider", async () => {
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
  const host = createTranslationHost({
    storage: null,
    adopter,
    lock: createDocumentPipelineLock(),
    store: memoryStore(),
  });
  expect(
    await host.retranslate({
      documentId: DOC,
      revisionId: REV,
      sourceBlockId: "b1",
    }),
  ).toEqual({
    ok: false,
    error: { code: "provider_not_configured", retryable: false },
  });
});

function successBlock(formulaDigest: string) {
  return {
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
    formulaDigest,
    check: { result: "passed" as const, codes: [] },
    updatedAt: "2026-12-21T00:00:00.000Z",
  };
}

function memoryStore(): TranslationStore {
  const blocks = new Map<string, ReturnType<typeof successBlock>>();
  const store = {
    readBlock(
      documentId: string,
      revisionId: string,
      sourceBlockId: string,
      version: number,
    ) {
      return blocks.get(key(documentId, revisionId, sourceBlockId, version));
    },
    listBlockVersions(
      documentId: string,
      revisionId: string,
      sourceBlockId: string,
    ) {
      return [...blocks.values()]
        .filter(
          (block) =>
            block.documentId === documentId &&
            block.revisionId === revisionId &&
            block.sourceBlockId === sourceBlockId,
        )
        .sort((left, right) => left.version - right.version);
    },
    listRevisionBlocks(documentId: string, revisionId: string) {
      return [...blocks.values()].filter(
        (block) =>
          block.documentId === documentId && block.revisionId === revisionId,
      );
    },
    writeBlock(block: ReturnType<typeof successBlock>) {
      blocks.set(
        key(
          block.documentId,
          block.revisionId,
          block.sourceBlockId,
          block.version,
        ),
        block,
      );
    },
    readCache() {
      return undefined;
    },
    writeCache() {
      return undefined;
    },
  };
  return store as unknown as TranslationStore;
}

function key(
  documentId: string,
  revisionId: string,
  sourceBlockId: string,
  version: number,
): string {
  return `${documentId}:${revisionId}:${sourceBlockId}:${String(version)}`;
}

function isOk(
  value: unknown,
): value is { ok: true; value: readonly unknown[] } {
  return (
    typeof value === "object" &&
    value !== null &&
    "ok" in value &&
    value.ok === true &&
    "value" in value &&
    Array.isArray(value.value)
  );
}
