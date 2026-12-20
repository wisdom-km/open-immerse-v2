import { expect, it } from "vitest";

import { createTranslateBlock, createTranslatePage } from "../../src/index.js";
import {
  createEmptyGlossary,
  createFakeBudgetGate,
  createFakeTranslationProvider,
  createFixedClock,
  createImmediateDelay,
  createMemoryTranslationStore,
} from "../../src/testing/index.js";

it("skips non-translatable blocks and reports progress", async () => {
  const env = setup();
  const progress: number[] = [];
  const result = await env.page({
    ...pageInput(),
    blocks: [
      block("b-1", "paragraph", "Hello."),
      block("b-2", "figure", "ignored"),
      block("b-3", "heading", "Title"),
    ],
    onProgress: (item) => {
      progress.push(item.done);
    },
  });
  expect(result.ok && result.value.queuedBlocks).toBe(2);
  expect(env.provider.calls).toHaveLength(2);
  expect(progress.at(-1)).toBe(2);
});

it("stops scheduling after cancel and does not treat cancel as failed", async () => {
  const signal = { aborted: false };
  const env = setup({
    script: () => {
      signal.aborted = true;
      return { ok: true as const, text: "你好。" };
    },
  });
  const result = await env.page({
    ...pageInput(),
    concurrency: 1,
    signal,
    blocks: [
      block("b-1", "paragraph", "One."),
      block("b-2", "paragraph", "Two."),
    ],
  });
  expect(result.ok && result.value.cancelled).toBe(true);
  expect(env.provider.calls.length).toBeLessThan(2);
  expect(
    env.store
      .listRevisionBlocks("doc-1", "rev-1")
      .some((item) => item.status === "failed"),
  ).toBe(false);
});

function setup(options?: {
  script?: Parameters<typeof createFakeTranslationProvider>[0];
}) {
  const store = createMemoryTranslationStore();
  const budget = createFakeBudgetGate();
  const provider = createFakeTranslationProvider(
    options?.script ?? { ok: true, text: "你好。" },
  );
  const translate = createTranslateBlock({
    store,
    provider,
    budget,
    glossary: createEmptyGlossary(),
    clock: createFixedClock(),
    delay: createImmediateDelay(),
  });
  return {
    store,
    provider,
    page: createTranslatePage(translate),
  };
}

function pageInput() {
  return {
    documentId: "doc-1",
    revisionId: "rev-1",
    currentRevisionId: "rev-1",
    jobId: "job-1",
    vendorId: "openai",
    capability: "translation",
    providerId: "openai",
    modelId: "gpt-6.3-astra",
    targetLang: "zh-CN" as const,
    polish: false,
  };
}

function block(
  sourceBlockId: string,
  blockKind: "paragraph" | "heading" | "figure",
  sourceText: string,
) {
  return {
    sourceBlockId,
    blockKind,
    sourceText,
    contextBefore: "",
    contextAfter: "",
  };
}
