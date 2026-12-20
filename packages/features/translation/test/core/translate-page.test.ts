import { expect, it } from "vitest";

import { createTranslateBlock, createTranslatePage } from "../../src/index.js";
import {
  createDedupingBudgetGate,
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

it("AC-06 concurrent blocks keep one settled reservation per paid request", async () => {
  const pair = createPairGate();
  const store = createMemoryTranslationStore();
  const budget = createDedupingBudgetGate();
  const provider = createFakeTranslationProvider(async () => {
    await pair.arrive();
    return { ok: true as const, text: "你好。" };
  });
  const page = createTranslatePage(
    createTranslateBlock({
      store,
      provider,
      budget,
      glossary: createEmptyGlossary(),
      clock: createFixedClock(),
      delay: createImmediateDelay(),
    }),
  );
  const result = await page({
    ...pageInput(),
    concurrency: 2,
    blocks: [
      block("b-1", "paragraph", "One."),
      block("b-2", "paragraph", "Two."),
      block("b-3", "paragraph", "Three."),
      block("b-4", "paragraph", "Four."),
    ],
  });
  expect(result.ok).toBe(true);
  expect(provider.calls).toHaveLength(4);
  expect(budget.reserves).toHaveLength(4);
  expect(new Set(budget.reserves.map((item) => item.jobId)).size).toBe(4);
  expect(budget.settled).toHaveLength(4);
  expect(new Set(budget.settled.map((item) => item.id)).size).toBe(4);
});

it("AC-76 persists failed block_too_long without calling the provider", async () => {
  const env = setup();
  const progress: number[] = [];
  const result = await env.page({
    ...pageInput(),
    onProgress: (item) => {
      progress.push(item.done);
    },
    blocks: [
      block("b-1", "paragraph", "Hello."),
      block("b-2", "paragraph", "x".repeat(13000)),
    ],
  });
  expect(result.ok && result.value.failedBlocks).toBe(1);
  expect(result.ok && result.value.queuedBlocks).toBe(2);
  expect(env.provider.calls).toHaveLength(1);
  expect(progress.at(-1)).toBe(2);
  const tooLong = env.store.readBlock("doc-1", "rev-1", "b-2", 1);
  expect(tooLong?.status).toBe("failed");
  expect(tooLong?.check.codes).toContain("block_too_long");
  expect(env.store.readBlock("doc-1", "rev-1", "b-1", 1)?.status).toBe(
    "success",
  );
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

function createPairGate() {
  let waiting: Array<() => void> = [];
  return {
    arrive() {
      return new Promise<void>((resolve) => {
        waiting.push(resolve);
        if (waiting.length === 2) {
          const batch = waiting;
          waiting = [];
          for (const done of batch) {
            done();
          }
        }
      });
    },
  };
}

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
