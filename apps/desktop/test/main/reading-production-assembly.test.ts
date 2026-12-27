import { Buffer } from "node:buffer";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { expect, it, vi } from "vitest";

import { createExtractEvents } from "../../src/main/extract-events.js";
import { createExtractHost } from "../../src/main/extract-host.js";
import { createIngestHost } from "../../src/main/ingest-wiring.js";
import type { IpcCommandContext } from "../../src/main/ipc/ipc-router.js";
import { createPageCountResolver } from "../../src/main/page-count-resolver.js";
import { createReadingEvents } from "../../src/main/reading-events.js";
import { createSettingsEgressHost } from "../../src/main/settings-egress-host.js";
import { createTranslationScheduler } from "../../src/main/translation-scheduler.js";
import { createDocumentPipelineLock } from "../../src/main/document-pipeline-lock.js";
import { createDesktopPageAdopter } from "../../src/main/ingest-runtime.js";
import { createTranslationHost } from "../../src/main/translation-wiring.js";
import { createMemoryStore } from "./provider-fakes.js";

const picked = vi.hoisted(() => ({
  files: [] as string[],
  onQuit: [] as Array<() => void>,
  windows: [] as Array<{
    isDestroyed: () => boolean;
    webContents: {
      isDestroyed: () => boolean;
      isLoading: () => boolean;
      send: (channel: string, payload: unknown) => void;
    };
  }>,
  sent: [] as Array<{ channel: string; payload: unknown }>,
}));

vi.mock("electron", () => {
  return {
    app: {
      on(event: string, listener: () => void) {
        if (event === "will-quit") {
          picked.onQuit.push(listener);
        }
      },
    },
    BrowserWindow: {
      getAllWindows: () => picked.windows,
    },
    dialog: { showOpenDialogSync: () => picked.files },
    Menu: {
      setApplicationMenu: () => undefined,
      buildFromTemplate: () => [],
    },
    safeStorage: {
      isEncryptionAvailable() {
        return true;
      },
      encryptString(plain: string) {
        return Buffer.from(plain, "utf8");
      },
      decryptString(buffer: Uint8Array) {
        return Buffer.from(buffer).toString("utf8");
      },
    },
  };
});

const context: IpcCommandContext = {
  requestId: "assembly",
  senderWebContentsId: 0,
};

const DOC = "a".repeat(64);

it("shares one egress host so answering consent is visible to ingest", async () => {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-shared-egress-"));
  try {
    const { openWiredLibrary } = await import(
      "../../src/main/library-wiring.js"
    );
    const main = openWiredLibrary(path.join(root, "data"));
    try {
      expect(main.storage).not.toBeNull();
      if (main.storage === null) {
        return;
      }
      const host = createSettingsEgressHost({ storage: main.storage });
      const { settingsCommandHandlers } = await import(
        "../../src/main/settings-wiring.js"
      );
      const { settingsAiCommandHandlers } = await import(
        "../../src/main/settings-ai-wiring.js"
      );
      const settings = settingsCommandHandlers(main.storage, host);
      const ai = settingsAiCommandHandlers(main.storage, host);
      expect(
        await ai.get("settings.saveAiService")?.(
          {
            capability: "multimodal",
            vendorId: "vendor-a",
            format: "openai-chat",
            baseUrl: "https://api.example.test/v1",
            modelId: "model-a",
            allowedHosts: ["api.example.test"],
            secret: "oitest_ai_service_key",
          },
          context,
        ),
      ).toMatchObject({ ok: true });
      const { ingestEgressTargets } = await import(
        "../../src/main/ingest-egress-targets.js"
      );
      const ingest = createIngestHost({
        storage: main.storage,
        egressHost: host,
        pageCountFor: () => 1,
        deps: {
          extractor: {
            extract(input) {
              return Promise.resolve({
                ok: true,
                value: {
                  page: input.page,
                  image: {
                    page: input.page,
                    mimeType: "image/png",
                    bytes: Uint8Array.from([1]),
                  },
                  textLayer: {
                    page: input.page,
                    textLayer: "trusted",
                    glyphs: [],
                  },
                },
              });
            },
          },
          recognizer: {
            recognize(input) {
              return Promise.resolve({
                ok: true,
                value: {
                  page: input.pageImage.page,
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
              });
            },
          },
          translator: {
            status() {
              return {
                ok: true,
                value: { complete: true, failed: false, retryable: false },
              };
            },
            translatePage() {
              return Promise.resolve({
                ok: true,
                value: { complete: true, failed: false, retryable: false },
              });
            },
          },
          egressTargets: ingestEgressTargets(main.storage),
        },
      });
      const notices: string[] = [];
      host.subscribeConsentRequired((payload) => {
        notices.push(payload.requestId);
      });
      expect(
        await ingest.startDocument({ documentId: DOC, pageCount: 1 }),
      ).toMatchObject({ ok: true });
      await ingest.whenIdle(DOC);
      expect(notices.length).toBeGreaterThan(0);
      expect(
        await settings.get("settings.answerEgressConsent")?.(
          { requestId: notices[0] ?? "", granted: true },
          context,
        ),
      ).toEqual({ ok: true, value: { vendorId: "vendor-a" } });
      expect(
        await host.check({
          vendorId: "vendor-a",
          capability: "multimodal",
          host: "api.example.test",
        }),
      ).toBe("allow");
      expect(await ingest.resumeDocument({ documentId: DOC })).toMatchObject({
        ok: true,
      });
      await ingest.whenIdle(DOC);
      ingest.close();
    } finally {
      main.close();
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

it("injects one budget gate into production reading ports", async () => {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-shared-budget-"));
  try {
    const { openWiredLibrary } = await import(
      "../../src/main/library-wiring.js"
    );
    const { createReadingPipeline } = await import(
      "../../src/main/reading-pipeline-wiring.js"
    );
    const { createSettingsEgressHost: createHost } = await import(
      "../../src/main/settings-egress-host.js"
    );
    const main = openWiredLibrary(path.join(root, "data"));
    try {
      expect(main.storage).not.toBeNull();
      if (main.storage === null) {
        return;
      }
      const pipeline = createReadingPipeline(main, {
        egress: createHost({ storage: main.storage }),
      });
      expect(pipeline.ports?.budget).toBeDefined();
      expect(pipeline.ports?.extractor).toBeDefined();
      expect(pipeline.ports?.recognizer).toBeDefined();
      expect(pipeline.ports?.translator).toBeDefined();
      pipeline.close();
    } finally {
      main.close();
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

it("does not treat an adopted page number as the document page count", async () => {
  const adopter = createDesktopPageAdopter();
  adopter.adoptRecognition({
    documentId: DOC,
    recognition: {
      page: 3,
      blocks: [
        {
          blockId: "b3",
          kind: "paragraph",
          text: "p3",
          latex: null,
          bbox: { x: 0.1, y: 0.1, width: 0.2, height: 0.05 },
        },
      ],
    },
    textLayer: { page: 3, textLayer: "trusted", glyphs: [] },
  });
  const resolver = createPageCountResolver({
    storage: null,
    extractor: {
      extract() {
        return Promise.resolve({
          ok: false,
          error: { code: "rejected", retryable: false },
        });
      },
    },
  });
  expect(adopter.listAdopted(DOC).ok).toBe(true);
  expect(resolver.recorded(DOC)).toBeUndefined();
  expect(await resolver.resolve(DOC)).toBeUndefined();
});

it("reads omitted revisionId from the current adopted page", () => {
  const adopter = adoptParagraph();
  const host = createTranslationHost({
    storage: null,
    adopter,
    lock: createDocumentPipelineLock(),
    store: memoryStore(),
  });
  expect(host.readBlocks({ documentId: "doc-tr-1" })).toMatchObject({
    ok: true,
  });
  expect(
    host.readBlocks({ documentId: "doc-tr-1", revisionId: "rev-old" }),
  ).toEqual({
    ok: false,
    error: {
      code: "revision_stale",
      retryable: false,
      detail: { currentRevisionId: "rev-doc-tr-1-1" },
    },
  });
});

it("maps retranslate cancelled onto the command result", async () => {
  const host = createTranslationHost({
    storage: null,
    adopter: adoptParagraph(),
    lock: createDocumentPipelineLock(),
    store: memoryStore(),
    retranslateBlock: () =>
      Promise.resolve({ ok: false, error: { code: "cancelled" } }),
  });
  expect(
    await host.retranslate({
      documentId: "doc-tr-1",
      sourceBlockId: "b1",
    }),
  ).toEqual({
    ok: false,
    error: { code: "cancelled", retryable: false },
  });
});

it("starts an unregistered document when resume is requested", async () => {
  const host = createIngestHost({
    storage: null,
    pageCountFor: () => 1,
  });
  expect(await host.resumeDocument({ documentId: "doc-ingest-1" })).toEqual({
    ok: true,
    value: { jobId: "pipeline-1", reusedBlocks: 0, queuedBlocks: 0 },
  });
  await host.whenIdle("doc-ingest-1");
});

it("issues unique extract request ids and times out", async () => {
  const seen: string[] = [];
  const host = createExtractHost({
    timeoutMs: 20,
    events: {
      emitExtractPage(payload) {
        if (
          typeof payload === "object" &&
          payload !== null &&
          "requestId" in payload &&
          typeof payload.requestId === "string"
        ) {
          seen.push(payload.requestId);
        }
      },
      pullPageImage() {
        return Promise.resolve(undefined);
      },
    },
  });
  const first = host.extractor.extract({ documentId: DOC, page: 1 });
  const second = host.extractor.extract({ documentId: DOC, page: 1 });
  expect(await first).toEqual({
    ok: false,
    error: { code: "rejected", retryable: false },
  });
  expect(await second).toEqual({
    ok: false,
    error: { code: "rejected", retryable: false },
  });
  expect(seen).toHaveLength(2);
  expect(seen[0]).not.toBe(seen[1]);
  host.close();
});

it("binds production settings and AI handlers on startLibrary", async () => {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-start-library-"));
  try {
    const { startLibrary } = await import("../../src/main/library-wiring.js");
    const handlers = startLibrary(path.join(root, "data"), () => undefined);
    expect(handlers.has("settings.saveAiService")).toBe(true);
    expect(handlers.has("settings.getAiServiceStatus")).toBe(true);
    expect(handlers.has("settings.answerEgressConsent")).toBe(true);
    expect(handlers.has("pdfExtract.submitPageExtract")).toBe(true);
    for (const listener of picked.onQuit.splice(0)) {
      listener();
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

it("rejects extract submit when page exceeds pageCount or asset is missing", async () => {
  const host = createExtractHost({
    timeoutMs: 1000,
    events: {
      emitExtractPage() {
        return undefined;
      },
      pullPageImage() {
        return Promise.resolve(undefined);
      },
    },
    nextRequestId: () => "req-1",
  });
  const pending = host.extractor.extract({ documentId: DOC, page: 1 });
  expect(
    await host.submit({
      requestId: "req-1",
      documentId: DOC,
      page: 1,
      pageCount: 1,
      ok: true,
      assetId: "missing-image",
      mimeType: "image/png",
      textLayer: "trusted",
      glyphs: [],
      spans: [],
    }),
  ).toEqual({ ok: true, value: { requestId: "req-1" } });
  expect(await pending).toEqual({
    ok: false,
    error: { code: "rejected", retryable: false },
  });
  host.close();
});

it("rejects extract submit when the page is past pageCount", async () => {
  const host = createExtractHost({
    timeoutMs: 1000,
    events: {
      emitExtractPage() {
        return undefined;
      },
      pullPageImage() {
        return Promise.resolve(Uint8Array.from([1]));
      },
    },
    nextRequestId: () => "req-page",
  });
  const pending = host.extractor.extract({ documentId: DOC, page: 2 });
  expect(
    await host.submit({
      requestId: "req-page",
      documentId: DOC,
      page: 2,
      pageCount: 1,
      ok: true,
      assetId: "pageimg-1",
      mimeType: "image/png",
      textLayer: "trusted",
      glyphs: [],
      spans: [],
    }),
  ).toEqual({ ok: true, value: { requestId: "req-page" } });
  expect(await pending).toEqual({
    ok: false,
    error: { code: "rejected", retryable: false },
  });
  host.close();
});

it("times out extract when pullPageImage hangs after submit", async () => {
  const host = createExtractHost({
    timeoutMs: 30,
    events: {
      emitExtractPage() {
        return undefined;
      },
      pullPageImage() {
        return new Promise(() => undefined);
      },
    },
    nextRequestId: () => "req-hang",
  });
  const pending = host.extractor.extract({ documentId: DOC, page: 1 });
  expect(
    await host.submit({
      requestId: "req-hang",
      documentId: DOC,
      page: 1,
      pageCount: 1,
      ok: true,
      assetId: "pageimg-1",
      mimeType: "image/png",
      textLayer: "trusted",
      glyphs: [],
      spans: [],
    }),
  ).toEqual({ ok: true, value: { requestId: "req-hang" } });
  expect(await pending).toEqual({
    ok: false,
    error: { code: "rejected", retryable: false },
  });
  host.close();
});

it("cancels extract when close runs during a hung page image pull", async () => {
  let release: (() => void) | undefined;
  const host = createExtractHost({
    timeoutMs: 1000,
    events: {
      emitExtractPage() {
        return undefined;
      },
      pullPageImage() {
        return new Promise((resolve) => {
          release = () => {
            resolve(Uint8Array.from([1]));
          };
        });
      },
    },
    nextRequestId: () => "req-close",
  });
  const pending = host.extractor.extract({ documentId: DOC, page: 1 });
  expect(
    await host.submit({
      requestId: "req-close",
      documentId: DOC,
      page: 1,
      pageCount: 1,
      ok: true,
      assetId: "pageimg-1",
      mimeType: "image/png",
      textLayer: "trusted",
      glyphs: [],
      spans: [],
    }),
  ).toEqual({ ok: true, value: { requestId: "req-close" } });
  host.close();
  expect(await pending).toEqual({
    ok: false,
    error: { code: "cancelled", retryable: false },
  });
  release?.();
});

it("reuses a request id after the used set is trimmed", async () => {
  const ids = ["id-a", "id-b", "id-a"];
  let step = 0;
  const seen: string[] = [];
  const host = createExtractHost({
    timeoutMs: 20,
    usedLimit: 1,
    nextRequestId: () => {
      const next = ids[step] ?? "id-x";
      step += 1;
      return next;
    },
    events: {
      emitExtractPage(payload) {
        if (
          typeof payload === "object" &&
          payload !== null &&
          "requestId" in payload &&
          typeof payload.requestId === "string"
        ) {
          seen.push(payload.requestId);
        }
      },
      pullPageImage() {
        return Promise.resolve(undefined);
      },
    },
  });
  await host.extractor.extract({ documentId: DOC, page: 1 });
  await host.extractor.extract({ documentId: DOC, page: 1 });
  await host.extractor.extract({ documentId: DOC, page: 1 });
  expect(seen).toEqual(["id-a", "id-b", "id-a"]);
  host.close();
});

it("tolerates extract dispose failure on close", () => {
  const host = createExtractHost({
    events: createExtractEvents({ listWindows: () => [] }),
  });
  expect(() => {
    host.close();
  }).not.toThrow();
});

it("drops reading events when the window is loading or destroyed", () => {
  picked.sent = [];
  picked.windows = [
    fakeWindow({ loading: true }),
    fakeWindow({ destroyed: true }),
  ];
  const events = createReadingEvents();
  events.emitProgress({
    jobId: "pipeline-1",
    documentId: DOC,
    step: "recognize",
    done: 1,
    total: 2,
    unit: "pages",
  });
  expect(picked.sent).toEqual([]);
});

it("keeps the latest translation version when an older version failed", () => {
  const store = createMemoryStore();
  store.writeBlock(
    failedBlock(1) as unknown as Parameters<typeof store.writeBlock>[0],
  );
  store.writeBlock(
    successBlock(2) as unknown as Parameters<typeof store.writeBlock>[0],
  );
  const scheduler = createTranslationScheduler({
    budget: {
      reserve: () =>
        Promise.resolve({
          ok: false,
          error: {
            code: "budget_exhausted",
            account: { vendorId: "openai", capability: "translation" },
            limitKind: "requests",
          },
        }),
      settle: () => Promise.resolve(),
      release: () => Promise.resolve(),
    },
    store,
    resolveTransport: () => ({ status: "unconfigured" }),
  });
  expect(
    scheduler.status({ documentId: "doc-1", revisionId: "rev-1" }),
  ).toEqual({
    ok: true,
    value: { complete: false, failed: false, retryable: false },
  });
});

function adoptParagraph() {
  const adopter = createDesktopPageAdopter();
  adopter.adoptRecognition({
    documentId: "doc-tr-1",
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
    textLayer: { page: 1, textLayer: "trusted", glyphs: [] },
  });
  return adopter;
}

function memoryStore() {
  return createMemoryStore();
}

function fakeWindow(flags: {
  readonly loading?: boolean;
  readonly destroyed?: boolean;
}) {
  return {
    isDestroyed: () => flags.destroyed === true,
    webContents: {
      isDestroyed: () => flags.destroyed === true,
      isLoading: () => flags.loading === true,
      send(channel: string, payload: unknown) {
        picked.sent.push({ channel, payload });
      },
    },
  };
}

function failedBlock(version: number) {
  return {
    documentId: "doc-1",
    revisionId: "rev-1",
    sourceBlockId: "b-1",
    blockKind: "paragraph" as const,
    version,
    status: "failed" as const,
    failureKind: "network" as const,
    markdown: null,
    crops: [],
    formatVersion: "oi-md/1" as const,
    model: { providerId: "p", modelId: "m" },
    targetLang: "zh-CN" as const,
    cacheKey: "cache-1",
    formulaDigest: "d",
    check: { result: "failed" as const, codes: [] },
    updatedAt: "2026-12-21T00:00:00.000Z",
  };
}

function successBlock(version: number) {
  return {
    ...failedBlock(version),
    status: "success" as const,
    failureKind: null,
    markdown: "你好。",
    check: { result: "passed" as const, codes: [] },
  };
}
