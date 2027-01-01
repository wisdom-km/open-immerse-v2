import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import {
  createRetranslateBlock,
  createTranslateBlock,
  glossaryHitsForBlock,
  buildTranslatePrompt,
} from "@oi/feature-translation";
import {
  applyTermExtractionMigrations,
  createSqliteTermStore,
} from "@oi/feature-term-extraction/adapters";
import { openAppStorage, type AppStorage } from "@oi/platform-node";
import { expect, it } from "vitest";

import {
  emptyChatImages,
  resolveProviderTransport,
} from "../../src/main/provider-transport-wiring.js";
import {
  createDesktopGlossaryProvider,
  GlossaryReadError,
} from "../../src/main/terms-glossary.js";
import { createTranslationScheduler } from "../../src/main/translation-scheduler.js";
import {
  TEST_SECRET,
  allowEgress,
  createFakeBudget,
  createFakeChatTransport,
  createMemoryStore,
  mockFetch,
  openaiBinding,
  openaiChat,
} from "./provider-fakes.js";

const DOC = "cd".repeat(32);
const BLOCKS = [
  {
    blockId: "b-1",
    kind: "paragraph" as const,
    text: "Attention is useful.",
    latex: null,
  },
];

it("keeps the empty glossary prompt byte-identical", async () => {
  await withStore(async (storage) => {
    const glossary = createDesktopGlossaryProvider(
      createSqliteTermStore(storage, {
        nowIso: () => "2026-01-01T00:00:00.000Z",
      }),
    );
    const entries = await glossary.entriesFor(DOC);
    expect(entries).toEqual([]);
    const empty = buildTranslatePrompt({
      placeholderText: "Attention is useful.",
      blockKind: "paragraph",
      targetLang: "zh-CN",
      glossaryHits: [],
      contextBefore: "",
      contextAfter: "",
    });
    const fromStore = buildTranslatePrompt({
      placeholderText: "Attention is useful.",
      blockKind: "paragraph",
      targetLang: "zh-CN",
      glossaryHits: glossaryHitsForBlock("Attention is useful.", entries),
      contextBefore: "",
      contextAfter: "",
    });
    expect(fromStore.user).toBe(empty.user);
    expect(fromStore.system).toBe(empty.system);
  });
});

it("injects a matching glossary hit into the initial translation prompt", async () => {
  await withStore(async (storage) => {
    const store = createSqliteTermStore(storage, {
      nowIso: () => "2026-01-01T00:00:00.000Z",
    });
    store.insertLibraryGlossary({ source: "Attention", target: "注意力" });
    const glossary = createDesktopGlossaryProvider(store);
    const mocked = mockFetch((call) => {
      expect(call.body).toContain("Attention → 注意力");
      return openaiChat("注意力很有用。");
    });
    const budget = createFakeBudget();
    const scheduler = createTranslationScheduler({
      budget,
      store: createMemoryStore(),
      glossary,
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
      documentId: DOC,
      revisionId: "rev-1",
      page: 1,
      blocks: BLOCKS,
    });
    expect(result.ok).toBe(true);
    expect(mocked.calls).toHaveLength(1);
  });
});

it("returns a visible error when the initial translation cannot read the glossary", async () => {
  const mocked = mockFetch(() => openaiChat("unused"));
  const budget = createFakeBudget();
  const scheduler = createTranslationScheduler({
    budget,
    store: createMemoryStore(),
    glossary: {
      entriesFor() {
        return Promise.reject(new GlossaryReadError());
      },
    },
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
  expect(
    await scheduler.translatePage({
      documentId: DOC,
      revisionId: "rev-1",
      page: 1,
      blocks: BLOCKS,
    }),
  ).toEqual({
    ok: false,
    error: { code: "provider_failed", retryable: false },
  });
  expect(mocked.calls).toHaveLength(0);
});

it("uses the real glossary on single-block retranslate and does not hide a read failure", async () => {
  await withStore(async (storage) => {
    const termStore = createSqliteTermStore(storage, {
      nowIso: () => "2026-01-01T00:00:00.000Z",
    });
    termStore.insertLibraryGlossary({ source: "Attention", target: "注意力" });
    const glossary = createDesktopGlossaryProvider(termStore);
    const translationStore = createMemoryStore();
    const budget = createFakeBudget();
    const mocked = mockFetch((call) => {
      expect(call.body).toContain("Attention → 注意力");
      return openaiChat("注意力很有用。");
    });
    const resolved = resolveProviderTransport({
      binding: openaiBinding({ credentialSlot: "ai_translation" }),
      readSecret: () => TEST_SECRET,
      egress: allowEgress(),
      budget,
      images: emptyChatImages(),
      capability: "translation",
      createTransport: createFakeChatTransport,
      fetch: mocked.fetch,
      timeoutMs: 1000,
    });
    expect(resolved.status).toBe("ready");
    if (resolved.status !== "ready") {
      return;
    }
    const { createLlmTranslationProvider } = await import(
      "@oi/feature-translation/adapters"
    );
    const retranslate = createRetranslateBlock({
      store: translationStore,
      clock: { nowIso: () => "2026-01-01T00:00:00.000Z" },
      translateBlock: createTranslateBlock({
        store: translationStore,
        provider: createLlmTranslationProvider({ chat: resolved.chat }),
        budget,
        glossary,
        clock: { nowIso: () => "2026-01-01T00:00:00.000Z" },
        delay: { wait: () => Promise.resolve() },
      }),
    });
    const first = await retranslate({
      documentId: DOC,
      revisionId: "rev-1",
      currentRevisionId: "rev-1",
      jobId: "job-1",
      vendorId: "openai",
      capability: "translation",
      providerId: "openai",
      modelId: "gpt-6.3-astra",
      targetLang: "zh-CN",
      polish: false,
      sourceBlockId: "b-1",
      blockKind: "paragraph",
      sourceText: "Attention is useful.",
      contextBefore: "",
      contextAfter: "",
    });
    expect(first.ok).toBe(true);
    termStore.upsertLibraryGlossary({
      source: "Attention",
      target: "注意",
    });
    const stored = translationStore.readBlock(DOC, "rev-1", "b-1", 1);
    expect(stored?.markdown).toBe("注意力很有用。");
    await expect(
      createTranslateBlock({
        store: createMemoryStore(),
        provider: createLlmTranslationProvider({ chat: resolved.chat }),
        budget,
        glossary: {
          entriesFor() {
            return Promise.reject(new GlossaryReadError());
          },
        },
        clock: { nowIso: () => "2026-01-01T00:00:00.000Z" },
        delay: { wait: () => Promise.resolve() },
      })({
        documentId: DOC,
        revisionId: "rev-1",
        currentRevisionId: "rev-1",
        jobId: "job-2",
        vendorId: "openai",
        capability: "translation",
        providerId: "openai",
        modelId: "gpt-6.3-astra",
        targetLang: "zh-CN",
        polish: false,
        sourceBlockId: "b-1",
        blockKind: "paragraph",
        sourceText: "Attention is useful.",
        contextBefore: "",
        contextAfter: "",
        mode: "retranslateBlock",
        version: 2,
      }),
    ).rejects.toBeInstanceOf(GlossaryReadError);
  });
});

async function withStore(
  work: (storage: AppStorage) => Promise<void>,
): Promise<void> {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-terms-glossary-"));
  const opened = openAppStorage({
    dataRoot: root,
    clock: { nowMs: () => Date.now() },
  });
  try {
    expect(opened.ok).toBe(true);
    if (!opened.ok) {
      return;
    }
    applyTermExtractionMigrations(opened.value);
    await work(opened.value);
    opened.value.close();
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}
