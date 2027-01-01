import { expect, it } from "vitest";

import {
  emptyChatImages,
  resolveProviderTransport,
} from "../../src/main/provider-transport-wiring.js";
import { createTranslationScheduler } from "../../src/main/translation-scheduler.js";
import {
  TEST_SECRET,
  allowEgress,
  createFakeBudget,
  createFakeChatTransport,
  createMemoryStore,
  hangingFetch,
  mockFetch,
  openaiBinding,
  openaiChat,
} from "./provider-fakes.js";

const BLOCKS = [
  {
    blockId: "b-1",
    kind: "paragraph" as const,
    text: "Hello world.",
    latex: null,
  },
  {
    blockId: "b-2",
    kind: "figure" as const,
    text: "ignored",
    latex: null,
  },
];

it("translates translatable blocks and reports complete", async () => {
  const mocked = mockFetch(() => openaiChat("你好世界。"));
  const budget = createFakeBudget();
  const store = createMemoryStore();
  const scheduler = createTranslationScheduler({
    budget,
    store,
    resolveTransport: () =>
      resolveProviderTransport({
        binding: openaiBinding({ credentialSlot: "ai_translation" }),
        readSecret: () => TEST_SECRET,
        egress: allowEgress(),
        budget,
        images: emptyChatImages(),
        capability: "translation",
        createTransport: createFakeChatTransport,
        fetch: mocked.fetch,
        timeoutMs: 1000,
      }),
  });
  const result = await scheduler.translatePage({
    documentId: "doc-1",
    revisionId: "rev-1",
    page: 1,
    blocks: BLOCKS,
  });
  expect(result).toEqual({
    ok: true,
    value: { complete: true, failed: false, retryable: false },
  });
  expect(mocked.calls).toHaveLength(1);
  expect(budget.reserves).toHaveLength(1);
  expect(
    scheduler.status({ documentId: "doc-1", revisionId: "rev-1" }),
  ).toEqual({
    ok: true,
    value: { complete: true, failed: false, retryable: false },
  });
});

it("rejects without sending when translation is unconfigured", async () => {
  const mocked = mockFetch(() => openaiChat("unused"));
  const scheduler = createTranslationScheduler({
    budget: createFakeBudget(),
    store: createMemoryStore(),
    resolveTransport: () =>
      resolveProviderTransport({
        binding: null,
        readSecret: () => TEST_SECRET,
        egress: allowEgress(),
        budget: createFakeBudget(),
        images: emptyChatImages(),
        capability: "translation",
        createTransport: createFakeChatTransport,
        fetch: mocked.fetch,
      }),
  });
  const result = await scheduler.translatePage({
    documentId: "doc-1",
    revisionId: "rev-1",
    page: 1,
    blocks: BLOCKS,
  });
  expect(result).toEqual({
    ok: false,
    error: { code: "provider_not_configured", retryable: false },
  });
  expect(mocked.calls).toHaveLength(0);
});

it("returns budget_exhausted at block reserve and sends zero requests", async () => {
  const mocked = mockFetch(() => openaiChat("unused"));
  const budget = createFakeBudget({ refuse: true });
  const scheduler = createTranslationScheduler({
    budget,
    store: createMemoryStore(),
    resolveTransport: () =>
      resolveProviderTransport({
        binding: openaiBinding({ credentialSlot: "ai_translation" }),
        readSecret: () => TEST_SECRET,
        egress: allowEgress(),
        budget,
        images: emptyChatImages(),
        capability: "translation",
        createTransport: createFakeChatTransport,
        fetch: mocked.fetch,
        timeoutMs: 1000,
      }),
  });
  const result = await scheduler.translatePage({
    documentId: "doc-1",
    revisionId: "rev-1",
    page: 1,
    blocks: BLOCKS,
  });
  expect(result).toEqual({
    ok: false,
    error: { code: "budget_exhausted", retryable: false },
  });
  expect(mocked.calls).toHaveLength(0);
});

it("returns cancelled when the signal is already aborted", async () => {
  const mocked = mockFetch(() => openaiChat("unused"));
  const scheduler = createTranslationScheduler({
    budget: createFakeBudget(),
    store: createMemoryStore(),
    resolveTransport: () =>
      resolveProviderTransport({
        binding: openaiBinding({ credentialSlot: "ai_translation" }),
        readSecret: () => TEST_SECRET,
        egress: allowEgress(),
        budget: createFakeBudget(),
        images: emptyChatImages(),
        capability: "translation",
        createTransport: createFakeChatTransport,
        fetch: mocked.fetch,
      }),
  });
  const result = await scheduler.translatePage({
    documentId: "doc-1",
    revisionId: "rev-1",
    page: 1,
    blocks: BLOCKS,
    signal: { aborted: true },
  });
  expect(result).toEqual({
    ok: false,
    error: { code: "cancelled", retryable: false },
  });
  expect(mocked.calls).toHaveLength(0);
});

it("marks the page failed when the provider returns an HTTP error", async () => {
  const budget = createFakeBudget();
  const store = createMemoryStore();
  const scheduler = createTranslationScheduler({
    budget,
    store,
    delay: { wait: () => Promise.resolve() },
    resolveTransport: () =>
      resolveProviderTransport({
        binding: openaiBinding({ credentialSlot: "ai_translation" }),
        readSecret: () => TEST_SECRET,
        egress: allowEgress(),
        budget,
        images: emptyChatImages(),
        capability: "translation",
        createTransport: createFakeChatTransport,
        fetch: () =>
          Promise.resolve(
            new Response("nope", {
              status: 500,
              headers: { "content-type": "text/plain" },
            }),
          ),
        timeoutMs: 1000,
      }),
  });
  const result = await scheduler.translatePage({
    documentId: "doc-1",
    revisionId: "rev-1",
    page: 1,
    blocks: BLOCKS,
  });
  expect(result.ok).toBe(true);
  if (!result.ok) {
    return;
  }
  expect(result.value.failed).toBe(true);
  expect(result.value.complete).toBe(false);
});

it("stops remaining blocks after budget_exhausted under concurrency", async () => {
  const mocked = mockFetch(() => openaiChat("unused"));
  const budget = createFakeBudget({ refuse: true });
  const scheduler = createTranslationScheduler({
    budget,
    store: createMemoryStore(),
    concurrency: 2,
    resolveTransport: () =>
      resolveProviderTransport({
        binding: openaiBinding({ credentialSlot: "ai_translation" }),
        readSecret: () => TEST_SECRET,
        egress: allowEgress(),
        budget,
        images: emptyChatImages(),
        capability: "translation",
        createTransport: createFakeChatTransport,
        fetch: mocked.fetch,
        timeoutMs: 1000,
      }),
  });
  const result = await scheduler.translatePage({
    documentId: "doc-1",
    revisionId: "rev-1",
    page: 1,
    blocks: [
      { blockId: "b-1", kind: "paragraph", text: "One.", latex: null },
      { blockId: "b-2", kind: "paragraph", text: "Two.", latex: null },
      { blockId: "b-3", kind: "paragraph", text: "Three.", latex: null },
    ],
  });
  expect(result).toEqual({
    ok: false,
    error: { code: "budget_exhausted", retryable: false },
  });
  expect(mocked.calls).toHaveLength(0);
});

it("reports complete after restart when stored blocks cover the adopted page", () => {
  const store = createMemoryStore();
  store.writeBlock({
    documentId: "doc-1",
    revisionId: "rev-1",
    sourceBlockId: "b-1",
    blockKind: "paragraph",
    version: 1,
    status: "success",
    failureKind: null,
    markdown: "你好世界。",
    crops: [],
    formatVersion: "oi-md/1",
    model: { providerId: "openai", modelId: "gpt-6.3-astra" },
    targetLang: "zh-CN",
    cacheKey: "cache-1",
    formulaDigest: "d",
    check: { result: "passed", codes: [] },
    updatedAt: "2026-12-21T00:00:00.000Z",
  } as never);
  const scheduler = createTranslationScheduler({
    budget: createFakeBudget(),
    store,
    resolveTransport: () => ({ status: "unconfigured" }),
    adoptedBlocksOf: () => BLOCKS,
  });
  expect(
    scheduler.status({ documentId: "doc-1", revisionId: "rev-1" }),
  ).toEqual({
    ok: true,
    value: { complete: true, failed: false, retryable: false },
  });
});

it("reports incomplete after restart when an adopted block is still missing", () => {
  const store = createMemoryStore();
  store.writeBlock({
    documentId: "doc-1",
    revisionId: "rev-1",
    sourceBlockId: "b-1",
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
    formulaDigest: "d",
    check: { result: "passed", codes: [] },
    updatedAt: "2026-12-21T00:00:00.000Z",
  } as never);
  const scheduler = createTranslationScheduler({
    budget: createFakeBudget(),
    store,
    resolveTransport: () => ({ status: "unconfigured" }),
    adoptedBlocksOf: () => [
      ...BLOCKS,
      {
        blockId: "b-3",
        kind: "paragraph" as const,
        text: "Second paragraph.",
        latex: null,
      },
    ],
  });
  expect(
    scheduler.status({ documentId: "doc-1", revisionId: "rev-1" }),
  ).toEqual({
    ok: true,
    value: { complete: false, failed: false, retryable: false },
  });
});

it("aborts an in-flight translation when the signal fires", async () => {
  const budget = createFakeBudget();
  const abort = new AbortController();
  const scheduler = createTranslationScheduler({
    budget,
    store: createMemoryStore(),
    resolveTransport: () =>
      resolveProviderTransport({
        binding: openaiBinding({ credentialSlot: "ai_translation" }),
        readSecret: () => TEST_SECRET,
        egress: allowEgress(),
        budget,
        images: emptyChatImages(),
        capability: "translation",
        createTransport: createFakeChatTransport,
        fetch: hangingFetch(),
        timeoutMs: 5000,
      }),
  });
  const pending = scheduler.translatePage({
    documentId: "doc-1",
    revisionId: "rev-1",
    page: 1,
    blocks: BLOCKS,
    signal: abort.signal,
  });
  abort.abort();
  const result = await pending;
  expect(result).toEqual({
    ok: false,
    error: { code: "cancelled", retryable: false },
  });
});
