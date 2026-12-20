import { expect, it } from "vitest";

import {
  createRetranslateBlock,
  createTranslateBlock,
  createTranslatePage,
} from "../../src/index.js";
import {
  createEmptyGlossary,
  createFakeBudgetGate,
  createFakeTranslationProvider,
  createFixedClock,
  createImmediateDelay,
  createMemoryTranslationStore,
} from "../../src/testing/index.js";

it("AC-73 retranslates without reading cache and overwrites the entry", async () => {
  const env = setup(["旧译文。", "新译文。"]);
  const first = await env.translate(blockInput());
  expect(first.ok && first.value.block.markdown).toBe("旧译文。");
  const again = await env.retranslate(retranslateInput());
  expect(again.ok && again.value.requested).toBe(true);
  expect(env.provider.calls).toHaveLength(2);
  expect(env.budget.reserves).toHaveLength(2);
  const page = await env.page({
    documentId: "doc-1",
    revisionId: "rev-1",
    currentRevisionId: "rev-1",
    jobId: "job-2",
    vendorId: "openai",
    capability: "translation",
    providerId: "openai",
    modelId: "gpt-6.3-astra",
    targetLang: "zh-CN",
    polish: false,
    blocks: [
      {
        sourceBlockId: "b-9",
        blockKind: "paragraph",
        sourceText: "Hello.",
        contextBefore: "",
        contextAfter: "",
      },
    ],
  });
  expect(page.ok && page.value.reusedBlocks).toBe(1);
  expect(page.ok && page.value.results[0]?.block.markdown).toBe("新译文。");
  expect(env.provider.calls).toHaveLength(2);
});

it("AC-73 leaves cache unchanged when retranslate fails", async () => {
  const env = setup(["见 ⟦f1⟧。", "没有占位的失败"]);
  const first = await env.translate({
    ...blockInput(),
    sourceText: "See $x$.",
  });
  expect(first.ok && first.value.block.status).toBe("success");
  const failed = await env.retranslate({
    ...retranslateInput(),
    sourceText: "See $x$.",
  });
  expect(failed.ok && failed.value.block.status).toBe("failed");
  const cached = env.store.readCache(
    failed.ok ? failed.value.block.cacheKey : "",
  );
  expect(cached?.markdown).toContain("$x$");
});

it("starts a later retranslate after the caller cancels", async () => {
  const env = setup(["旧译文。", "新译文。"]);
  const first = await env.translate(blockInput());
  expect(first.ok && first.value.block.status).toBe("success");
  const cancelled = await env.retranslate({
    ...retranslateInput(),
    signal: { aborted: true },
  });
  expect(cancelled).toEqual({ ok: false, error: { code: "cancelled" } });
  const versions = env.store.listBlockVersions("doc-1", "rev-1", "b-1");
  expect(versions.some((item) => item.status === "retranslating")).toBe(false);
  expect(versions.find((item) => item.version === 1)?.status).toBe("success");
  const again = await env.retranslate(retranslateInput());
  expect(again.ok && again.value.block.status).toBe("success");
  expect(again.ok && again.value.block.markdown).toBe("新译文。");
});

it("starts a later retranslate after budget_exhausted", async () => {
  const env = setup(["旧译文。", "新译文。"]);
  const first = await env.translate(blockInput());
  expect(first.ok && first.value.block.markdown).toBe("旧译文。");
  env.budget.refuseNext = true;
  const refused = await env.retranslate(retranslateInput());
  expect(refused).toEqual({
    ok: false,
    error: { code: "budget_exhausted" },
  });
  const versions = env.store.listBlockVersions("doc-1", "rev-1", "b-1");
  expect(versions.some((item) => item.status === "retranslating")).toBe(false);
  expect(versions.find((item) => item.version === 1)?.markdown).toBe(
    "旧译文。",
  );
  env.budget.refuseNext = false;
  const again = await env.retranslate(retranslateInput());
  expect(again.ok && again.value.block.status).toBe("success");
  expect(again.ok && again.value.block.markdown).toBe("新译文。");
});

it("rejects a second retranslate while one is running", async () => {
  const env = setup(["你好。"]);
  env.store.writeBlock({
    documentId: "doc-1" as never,
    revisionId: "rev-1" as never,
    sourceBlockId: "b-1" as never,
    blockKind: "paragraph",
    version: 2,
    status: "retranslating",
    failureKind: null,
    markdown: null,
    crops: [],
    formatVersion: "oi-md/1",
    model: { providerId: "openai", modelId: "gpt-6.3-astra" },
    targetLang: "zh-CN",
    cacheKey: "k",
    formulaDigest: "d",
    check: { result: "not_run", codes: [] },
    updatedAt: "2026-12-20T12:00:00.000Z",
  });
  const result = await env.retranslate(retranslateInput());
  expect(result).toEqual({
    ok: false,
    error: { code: "already_retranslating", version: 2 },
  });
});

function setup(texts: string[]) {
  const store = createMemoryTranslationStore();
  const budget = createFakeBudgetGate();
  let index = 0;
  const provider = createFakeTranslationProvider(() => {
    const text = texts[index] ?? texts[texts.length - 1] ?? "你好。";
    index += 1;
    return { ok: true, text };
  });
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
    budget,
    provider,
    translate,
    retranslate: createRetranslateBlock({
      store,
      clock: createFixedClock(),
      translateBlock: translate,
    }),
    page: createTranslatePage(translate),
  };
}

function blockInput() {
  return {
    ...retranslateInput(),
    version: 1,
    mode: "translatePage" as const,
  };
}

function retranslateInput() {
  return {
    documentId: "doc-1",
    revisionId: "rev-1",
    currentRevisionId: "rev-1",
    sourceBlockId: "b-1",
    blockKind: "paragraph" as const,
    sourceText: "Hello.",
    jobId: "job-1",
    vendorId: "openai",
    capability: "translation",
    providerId: "openai",
    modelId: "gpt-6.3-astra",
    targetLang: "zh-CN" as const,
    polish: false,
    contextBefore: "",
    contextAfter: "",
  };
}
