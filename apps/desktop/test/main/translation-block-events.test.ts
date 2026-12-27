import { expect, it, vi } from "vitest";

import { createMemoryStore } from "./provider-fakes.js";
import { observeTranslationStore } from "../../src/main/translation-block-events.js";
import {
  createReadingEvents,
  type ReadingEventTarget,
} from "../../src/main/reading-events.js";

const sent = vi.hoisted(() => ({
  calls: [] as unknown[],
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

it("emits onBlockChanged when a stored translation block is written", () => {
  sent.calls = [];
  const store = observeTranslationStore(
    createMemoryStore(),
    createReadingEvents(),
  );
  store.writeBlock(successBlock() as never);
  store.writeBlock({
    ...successBlock(),
    version: 2,
    status: "retranslating",
    markdown: "你好。",
  } as never);
  store.writeBlock({
    ...successBlock(),
    version: 2,
    status: "failed",
    failureKind: "network",
    markdown: null,
  } as never);
  expect(sent.calls).toEqual([
    {
      documentId: "doc-1",
      revisionId: "rev-1",
      sourceBlockId: "b1",
      status: "success",
      version: 1,
      failureKind: null,
    },
    {
      documentId: "doc-1",
      revisionId: "rev-1",
      sourceBlockId: "b1",
      status: "retranslating",
      version: 2,
      failureKind: null,
    },
    {
      documentId: "doc-1",
      revisionId: "rev-1",
      sourceBlockId: "b1",
      status: "failed",
      version: 2,
      failureKind: "network",
    },
  ]);
});

function successBlock() {
  return {
    documentId: "doc-1",
    revisionId: "rev-1",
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
    formulaDigest: "digest",
    check: { result: "passed" as const, codes: [] },
    updatedAt: "2026-12-21T00:00:00.000Z",
  };
}

function fakeWindow(): ReadingEventTarget {
  return {
    isDestroyed: () => false,
    webContents: {
      isDestroyed: () => false,
      isLoading: () => false,
      send(_channel: string, payload: unknown) {
        sent.calls.push(payload);
      },
    },
  };
}
