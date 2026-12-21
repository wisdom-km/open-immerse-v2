import type { StoredTranslationBlock } from "@oi/contracts";
import { expect, it } from "vitest";

import { createGetBlocks } from "../../src/index.js";
import {
  createFakeMarkdownRenderer,
  createMemoryTranslationStore,
} from "../../src/testing/index.js";

it("returns an empty list when the document has no translation blocks", () => {
  const getBlocks = setup().getBlocks;
  const result = getBlocks(request({ currentBlocks: [] }));
  expect(result).toEqual({ ok: true, value: [] });
});

it("returns not_found when the document is missing", () => {
  const result = setup().getBlocks(request({ currentRevisionId: null }));
  expect(result).toEqual({ ok: false, error: { code: "not_found" } });
});

it("returns revision_stale when the requested revision is not current", () => {
  const result = setup().getBlocks(
    request({ revisionId: "rev-old", currentRevisionId: "rev-1" }),
  );
  expect(result).toEqual({
    ok: false,
    error: { code: "revision_stale", currentRevisionId: "rev-1" },
  });
});

it("returns current display and rendered doc for a successful block", () => {
  const env = setup();
  env.store.writeBlock(successBlock({ markdown: "你好。" }));
  const result = env.getBlocks(request());
  expect(result.ok).toBe(true);
  if (!result.ok) {
    return;
  }
  expect(result.value).toHaveLength(1);
  expect(result.value[0]?.display).toBe("current");
  expect(result.value[0]?.shown?.markdown).toBe("你好。");
  expect(result.value[0]?.latest.version).toBe(1);
  expect(result.value[0]?.doc?.blocks[0]?.t).toBe("paragraph");
  expect(env.markdown.calls).toEqual([
    { text: "你好。", context: "translation" },
  ]);
});

it("AC-56 keeps the previous translation when retranslation failed", () => {
  const env = setup();
  env.store.writeBlock(successBlock({ markdown: "上一版。" }));
  env.store.writeBlock(
    successBlock({
      version: 2,
      status: "failed",
      failureKind: "network",
      markdown: null,
    }),
  );
  const result = env.getBlocks(request());
  expect(result.ok && result.value[0]?.display).toBe("previous_with_failure");
  expect(result.ok && result.value[0]?.shown?.markdown).toBe("上一版。");
  expect(result.ok && result.value[0]?.latest.status).toBe("failed");
  expect(result.ok && result.value[0]?.latest.failureKind).toBe("network");
  expect(result.ok && result.value[0]?.doc).not.toBeNull();
});

it("shows the previous translation while a block is retranslating", () => {
  const env = setup();
  env.store.writeBlock(successBlock({ markdown: "上一版。" }));
  env.store.writeBlock(
    successBlock({
      version: 2,
      status: "retranslating",
      markdown: "上一版。",
    }),
  );
  const result = env.getBlocks(request());
  expect(result.ok && result.value[0]?.display).toBe("retranslating");
  expect(result.ok && result.value[0]?.shown?.markdown).toBe("上一版。");
  expect(result.ok && result.value[0]?.latest.status).toBe("retranslating");
});

it("returns never_succeeded when the block has never succeeded", () => {
  const env = setup();
  env.store.writeBlock(
    successBlock({
      status: "failed",
      failureKind: "check_failed",
      markdown: null,
    }),
  );
  const result = env.getBlocks(request());
  expect(result.ok && result.value[0]?.display).toBe("never_succeeded");
  expect(result.ok && result.value[0]?.doc).toBeNull();
  expect(result.ok && result.value[0]?.formulaMarks).toEqual([]);
});

it("AC-57 treats a formulaDigest mismatch as pending and hides old markdown", () => {
  const env = setup();
  env.store.writeBlock(successBlock({ formulaDigest: "old-digest" }));
  const result = env.getBlocks(
    request({
      currentBlocks: [
        {
          sourceBlockId: "b-1",
          formulaDigest: "new-digest",
          formulas: [{ fragmentId: "f1", decision: "verified-latex" }],
        },
      ],
    }),
  );
  expect(result.ok && result.value[0]?.display).toBe("pending");
  expect(result.ok && result.value[0]?.shown).toBeNull();
  expect(result.ok && result.value[0]?.doc).toBeNull();
  expect(result.ok && result.value[0]?.formulaMarks).toEqual([]);
  expect(env.markdown.calls).toEqual([]);
});

it("AC-04 inserts crop nodes and emits latex formula marks", () => {
  const env = setup();
  env.store.writeBlock(
    successBlock({
      markdown: "见图。",
      crops: [
        {
          fragmentId: "f2",
          at: 1,
          display: "inline",
          kind: "crop",
          assetId: "asset-1" as never,
        },
      ],
    }),
  );
  const result = env.getBlocks(
    request({
      currentBlocks: [
        {
          sourceBlockId: "b-1",
          formulaDigest: "digest-1",
          formulas: [
            { fragmentId: "f1", decision: "verified-latex" },
            { fragmentId: "f2", decision: "source-crop" },
            { fragmentId: "f3", decision: "format-checked-latex" },
          ],
        },
      ],
    }),
  );
  expect(result.ok && result.value[0]?.formulaMarks).toEqual([
    { fragmentId: "f1", mark: "verified" },
    { fragmentId: "f3", mark: "format_checked" },
  ]);
  expect(
    result.ok && result.value[0]?.doc?.blocks.map((block) => block.t),
  ).toEqual(["paragraph", "formula_crop", "paragraph"]);
});

it("orders blocks by the current reading order across pages", () => {
  const env = setup();
  env.store.writeBlock(
    successBlock({ sourceBlockId: "p2-b", markdown: "第二页。" }),
  );
  env.store.writeBlock(
    successBlock({ sourceBlockId: "p1-b", markdown: "第一页。" }),
  );
  const result = env.getBlocks(
    request({
      currentBlocks: [
        {
          sourceBlockId: "p1-b",
          formulaDigest: "digest-1",
          formulas: [],
        },
        {
          sourceBlockId: "p2-b",
          formulaDigest: "digest-1",
          formulas: [],
        },
      ],
    }),
  );
  expect(
    result.ok && result.value.map((view) => view.latest.sourceBlockId),
  ).toEqual(["p1-b", "p2-b"]);
});

it("omits stored blocks that are missing from currentBlocks", () => {
  const env = setup();
  env.store.writeBlock(successBlock({ sourceBlockId: "b-1" }));
  env.store.writeBlock(
    successBlock({ sourceBlockId: "b-2", markdown: "旧块。" }),
  );
  const result = env.getBlocks(
    request({
      currentBlocks: [
        { sourceBlockId: "b-1", formulaDigest: "digest-1", formulas: [] },
      ],
    }),
  );
  expect(
    result.ok && result.value.map((view) => view.latest.sourceBlockId),
  ).toEqual(["b-1"]);
  expect(result.ok && result.value[0]?.display).toBe("current");
});

it("filters to the requested sourceBlockIds", () => {
  const env = setup();
  env.store.writeBlock(successBlock({ sourceBlockId: "b-1" }));
  env.store.writeBlock(successBlock({ sourceBlockId: "b-2" }));
  const result = env.getBlocks(
    request({
      sourceBlockIds: ["b-2"],
      currentBlocks: [
        { sourceBlockId: "b-1", formulaDigest: "digest-1", formulas: [] },
        { sourceBlockId: "b-2", formulaDigest: "digest-1", formulas: [] },
      ],
    }),
  );
  expect(
    result.ok && result.value.map((view) => view.latest.sourceBlockId),
  ).toEqual(["b-2"]);
});

function setup() {
  const store = createMemoryTranslationStore();
  const markdown = createFakeMarkdownRenderer();
  return {
    store,
    markdown,
    getBlocks: createGetBlocks({ store, markdown }),
  };
}

function request(
  overrides: Partial<Parameters<ReturnType<typeof createGetBlocks>>[0]> = {},
) {
  return {
    documentId: "doc-1",
    revisionId: "rev-1",
    currentRevisionId: "rev-1",
    currentBlocks: [
      {
        sourceBlockId: "b-1",
        formulaDigest: "digest-1",
        formulas: [],
      },
    ],
    ...overrides,
  };
}

function successBlock(
  overrides: Partial<Omit<StoredTranslationBlock, "sourceBlockId">> & {
    sourceBlockId?: string;
  } = {},
): StoredTranslationBlock {
  return {
    documentId: "doc-1" as never,
    revisionId: "rev-1" as never,
    blockKind: "paragraph",
    version: 1,
    status: "success",
    failureKind: null,
    markdown: "你好。",
    crops: [],
    formatVersion: "oi-md/1",
    model: { providerId: "openai", modelId: "gpt-6.3-astra" },
    targetLang: "zh-CN",
    cacheKey: "cache-1",
    formulaDigest: "digest-1",
    check: { result: "passed", codes: [] },
    updatedAt: "2026-12-20T12:00:00.000Z",
    ...overrides,
    sourceBlockId: (overrides.sourceBlockId ?? "b-1") as never,
  };
}
