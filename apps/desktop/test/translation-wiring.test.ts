import { expect, it } from "vitest";

import {
  computeFormulaDigest,
  digestFragmentsFromProtected,
  extractPlaceholders,
} from "@oi/feature-translation";
import type { TranslationStore } from "@oi/feature-translation";

import { createDocumentPipelineLock } from "../src/main/document-pipeline-lock.js";
import { createDesktopPageAdopter } from "../src/main/ingest-runtime.js";
import { readCurrentBlocks } from "../src/main/translation-current-blocks.js";
import { createTranslationHost } from "../src/main/translation-wiring.js";

const DOC = "doc-tr-1";
const REV = "rev-doc-tr-1-1";

it("reads current adopted blocks and renders shown markdown", () => {
  const adopter = adoptParagraph("Hello.");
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
  expectShown(host.readBlocks({ documentId: DOC, revisionId: REV }), "你好。");
});

it("returns stored translation for a paragraph with inline formula", () => {
  expectStoredParagraph("Let $x$ be.");
});

it("returns stored translation for a paragraph with inline code", () => {
  expectStoredParagraph("Use `code` here.");
});

it("returns stored translation for a standalone formula block", () => {
  const adopter = adoptBlock({
    blockId: "b1",
    kind: "formula_display",
    text: "$$a+b$$",
    latex: "a+b",
  });
  const view = readCurrentBlocks(adopter, DOC, REV);
  const digest = storeDigest("$$a+b$$");
  expect(view.currentBlocks[0]?.formulaDigest).toBe(digest);
  expect(digest).not.toBe(computeFormulaDigest([]));
  const store = memoryStore();
  store.writeBlock(
    successBlock(digest, {
      blockKind: "formula_display",
      markdown: "$$a+b$$",
    }) as unknown as Parameters<TranslationStore["writeBlock"]>[0],
  );
  const host = createTranslationHost({
    storage: null,
    adopter,
    lock: createDocumentPipelineLock(),
    store,
  });
  const result = host.readBlocks({ documentId: DOC, revisionId: REV });
  expect(result).toMatchObject({ ok: true });
  if (!isOk(result)) {
    return;
  }
  const block = result.value[0] as {
    display: string;
    shown: { markdown: string } | null;
  };
  expect(block.display).toBe("current");
  expect(block.shown?.markdown).toBe("$$a+b$$");
});

it("returns blocks from every adopted page when revisionId is omitted", () => {
  const adopter = createDesktopPageAdopter();
  adoptPage(adopter, 1, "b1", "Hello.");
  adoptPage(adopter, 2, "b2", "World.");
  const store = memoryStore();
  store.writeBlock(
    successBlock(storeDigest("Hello."), {
      sourceBlockId: "b1",
      revisionId: "rev-doc-tr-1-1",
    }) as unknown as Parameters<TranslationStore["writeBlock"]>[0],
  );
  store.writeBlock(
    successBlock(storeDigest("World."), {
      sourceBlockId: "b2",
      revisionId: "rev-doc-tr-1-2",
      markdown: "世界。",
    }) as unknown as Parameters<TranslationStore["writeBlock"]>[0],
  );
  const host = createTranslationHost({
    storage: null,
    adopter,
    lock: createDocumentPipelineLock(),
    store,
  });
  const result = host.readBlocks({ documentId: DOC });
  expect(result).toMatchObject({ ok: true });
  if (!isOk(result)) {
    return;
  }
  expect(result.value).toHaveLength(2);
  expect(
    host.readBlocks({ documentId: DOC, revisionId: "rev-old" }),
  ).toMatchObject({
    ok: false,
    error: { code: "revision_stale" },
  });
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

it("returns rejected when the document page count is below one", async () => {
  const host = createTranslationHost({
    storage: null,
    adopter: adoptParagraph("Hello."),
    lock: createDocumentPipelineLock(),
    store: memoryStore(),
    pageCountOf: () => 0,
  });
  expect(host.readBlocks({ documentId: DOC, revisionId: REV })).toEqual({
    ok: false,
    error: { code: "rejected", retryable: false },
  });
  expect(
    await host.retranslate({
      documentId: DOC,
      revisionId: REV,
      sourceBlockId: "b1",
    }),
  ).toEqual({
    ok: false,
    error: { code: "rejected", retryable: false },
  });
});

it("returns cancelled when retranslate is cancelled", async () => {
  const host = createTranslationHost({
    storage: null,
    adopter: adoptParagraph("Hello."),
    lock: createDocumentPipelineLock(),
    store: memoryStore(),
    retranslateBlock: () =>
      Promise.resolve({
        ok: false,
        error: { code: "cancelled" },
      }),
  });
  expect(
    await host.retranslate({
      documentId: DOC,
      revisionId: REV,
      sourceBlockId: "b1",
    }),
  ).toEqual({
    ok: false,
    error: { code: "cancelled", retryable: false },
  });
});

it("maps an undeclared retranslate code to handler_threw", async () => {
  const host = createTranslationHost({
    storage: null,
    adopter: adoptParagraph("Hello."),
    lock: createDocumentPipelineLock(),
    store: memoryStore(),
    retranslateBlock: () =>
      Promise.resolve({
        ok: false,
        error: { code: "network", retryable: true },
      } as never),
  });
  expect(
    await host.retranslate({
      documentId: DOC,
      revisionId: REV,
      sourceBlockId: "b1",
    }),
  ).toEqual({
    ok: false,
    error: { code: "handler_threw", retryable: true },
  });
});

it("returns provider_not_configured when retranslate has no provider", async () => {
  const adopter = adoptParagraph("Hello.");
  const lock = createDocumentPipelineLock();
  const host = createTranslationHost({
    storage: null,
    adopter,
    lock,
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
  expect(lock.current(DOC)).toBeUndefined();
});

it("holds the document lock and uses a unique jobId per retranslate", async () => {
  const adopter = adoptParagraph("Hello.");
  const lock = createDocumentPipelineLock();
  const seen: string[] = [];
  let gate = deferred();
  const host = createTranslationHost({
    storage: null,
    adopter,
    lock,
    store: memoryStore(),
    retranslateBlock: async (input) => {
      seen.push(input.jobId);
      await gate.promise;
      return {
        ok: true,
        value: {
          block: successBlock(computeFormulaDigest([])) as never,
          reusedCache: false,
          requested: true,
        },
      };
    },
  });
  const first = host.retranslate({
    documentId: DOC,
    revisionId: REV,
    sourceBlockId: "b1",
  });
  await waitFor(() => lock.current(DOC) !== undefined);
  expect(lock.current(DOC)?.jobId).toBe(seen[0]);
  expect(seen[0]).toMatch(/^retranslate-\d+$/);
  expect(seen[0]).not.toBe("retranslate-b1");
  expect(
    await host.retranslate({
      documentId: DOC,
      revisionId: REV,
      sourceBlockId: "b1",
    }),
  ).toEqual({
    ok: false,
    error: {
      code: "already_retranslating",
      retryable: false,
      detail: { version: 1 },
    },
  });
  gate.resolve();
  expect(await first).toEqual({ ok: true, value: { version: 1 } });
  expect(lock.current(DOC)).toBeUndefined();
  gate = deferred();
  const second = host.retranslate({
    documentId: DOC,
    revisionId: REV,
    sourceBlockId: "b1",
  });
  await waitFor(() => seen.length === 2);
  gate.resolve();
  expect(await second).toEqual({ ok: true, value: { version: 1 } });
  expect(seen[1]).toMatch(/^retranslate-\d+$/);
  expect(seen[1]).not.toBe(seen[0]);
  expect(lock.current(DOC)).toBeUndefined();
});

function expectStoredParagraph(sourceText: string): void {
  const adopter = adoptParagraph(sourceText);
  const view = readCurrentBlocks(adopter, DOC, REV);
  const digest = storeDigest(sourceText);
  expect(view.currentBlocks[0]?.formulaDigest).toBe(digest);
  expect(digest).not.toBe(computeFormulaDigest([]));
  const store = memoryStore();
  store.writeBlock(
    successBlock(digest) as unknown as Parameters<
      TranslationStore["writeBlock"]
    >[0],
  );
  const host = createTranslationHost({
    storage: null,
    adopter,
    lock: createDocumentPipelineLock(),
    store,
  });
  expectShown(host.readBlocks({ documentId: DOC, revisionId: REV }), "你好。");
}

function expectShown(result: unknown, markdown: string): void {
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
  expect(block.shown?.markdown).toBe(markdown);
  expect(block.doc?.fileId).toBeNull();
  expect(block.doc?.blocks[0]?.t).toBe("paragraph");
}

function storeDigest(sourceText: string): string {
  const extracted = extractPlaceholders({ sourceText });
  return computeFormulaDigest(
    digestFragmentsFromProtected(extracted.fragments),
  );
}

function adoptParagraph(text: string) {
  return adoptBlock({
    blockId: "b1",
    kind: "paragraph",
    text,
    latex: null,
  });
}

function adoptBlock(block: {
  readonly blockId: string;
  readonly kind: "paragraph" | "formula_display";
  readonly text: string;
  readonly latex: string | null;
}) {
  const adopter = createDesktopPageAdopter();
  adopter.adoptRecognition({
    documentId: DOC,
    recognition: {
      page: 1,
      blocks: [
        {
          blockId: block.blockId,
          kind: block.kind,
          text: block.text,
          latex: block.latex,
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
  return adopter;
}

function adoptPage(
  adopter: ReturnType<typeof createDesktopPageAdopter>,
  page: number,
  blockId: string,
  text: string,
): void {
  adopter.adoptRecognition({
    documentId: DOC,
    recognition: {
      page,
      blocks: [
        {
          blockId,
          kind: "paragraph",
          text,
          latex: null,
          bbox: { x: 0.1, y: 0.1, width: 0.4, height: 0.05 },
        },
      ],
    },
    textLayer: {
      page,
      textLayer: "trusted",
      glyphs: [],
    },
  });
}

function successBlock(
  formulaDigest: string,
  extra?: {
    readonly blockKind?: "paragraph" | "formula_display";
    readonly markdown?: string;
    readonly sourceBlockId?: string;
    readonly revisionId?: string;
  },
) {
  return {
    documentId: DOC,
    revisionId: extra?.revisionId ?? REV,
    sourceBlockId: extra?.sourceBlockId ?? "b1",
    blockKind: extra?.blockKind ?? ("paragraph" as const),
    version: 1,
    status: "success" as const,
    failureKind: null,
    markdown: extra?.markdown ?? "你好。",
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
