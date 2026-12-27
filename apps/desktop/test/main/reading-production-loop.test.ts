import { Buffer } from "node:buffer";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { expect, it, vi } from "vitest";

import type { IpcCommandContext } from "../../src/main/ipc/ipc-router.js";
import { createSettingsEgressHost } from "../../src/main/settings-egress-host.js";
import { createDesktopBudget } from "../../src/main/budget-wiring.js";
import { ingestEgressTargets } from "../../src/main/ingest-egress-targets.js";

const picked = vi.hoisted(() => ({
  windows: [] as Array<{
    isDestroyed: () => boolean;
    webContents: {
      isDestroyed: () => boolean;
      isLoading: () => boolean;
      send: (channel: string, payload: unknown) => void;
    };
  }>,
}));

vi.mock("electron", () => {
  return {
    app: {
      on() {
        return undefined;
      },
    },
    BrowserWindow: {
      getAllWindows: () => picked.windows,
    },
    dialog: { showOpenDialogSync: () => [] },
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
  requestId: "production-loop",
  senderWebContentsId: 0,
};

it("adopts pages and translates after recognition on the production sqlite facts store", async () => {
  const ran = await runProductionLoop({ translationRequests: 20 });
  try {
    expect(ran.adoptedPages).toBeGreaterThan(0);
    expect(ran.translationBlocks).toBeGreaterThan(0);
    expect(ran.translationCalls).toBeGreaterThan(0);
    expect(ran.recognitionCalls).toBeGreaterThan(0);
    expect(ran.blockEvents.length).toBeGreaterThan(0);
    expect(ran.blockEvents[0]).toMatchObject({
      status: "success",
      version: 1,
    });
  } finally {
    ran.close();
  }
}, 15_000);

it("returns budget_exhausted from startDocument when the translation cap is zero", async () => {
  const ran = await runProductionLoop({
    translationRequests: 0,
    expectBudgetExhausted: true,
  });
  try {
    expect(ran.translationCalls).toBe(0);
    expect(ran.translationBlocks).toBe(0);
  } finally {
    ran.close();
  }
}, 15_000);

it("reads AI config saved after the reading pipeline has already started", async () => {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-late-ai-"));
  try {
    const { openWiredLibrary } = await import(
      "../../src/main/library-wiring.js"
    );
    const { createReadingPipeline } = await import(
      "../../src/main/reading-pipeline-wiring.js"
    );
    const main = openWiredLibrary(path.join(root, "data"));
    try {
      expect(main.storage).not.toBeNull();
      if (main.storage === null) {
        return;
      }
      const host = createSettingsEgressHost({ storage: main.storage });
      const pipeline = createReadingPipeline(main, { egress: host });
      const targets = ingestEgressTargets(main.storage);
      expect(targets.recognition.vendorId).toBe("unconfigured");
      const { settingsAiCommandHandlers } = await import(
        "../../src/main/settings-ai-wiring.js"
      );
      const ai = settingsAiCommandHandlers(main.storage, host);
      expect(await saveAi(ai, "multimodal")).toMatchObject({ ok: true });
      expect(targets.recognition).toMatchObject({
        vendorId: "vendor-a",
        capability: "multimodal",
        host: "api.example.test",
      });
      expect(await host.check(targets.recognition)).toBe("ask");
      pipeline.close();
    } finally {
      main.close();
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

async function runProductionLoop(input: {
  readonly translationRequests: number;
  readonly expectBudgetExhausted?: boolean;
}): Promise<{
  readonly adoptedPages: number;
  readonly translationBlocks: number;
  readonly recognitionCalls: number;
  readonly translationCalls: number;
  readonly blockEvents: unknown[];
  readonly close: () => void;
}> {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-prod-loop-"));
  const source = path.join(root, "Paper.pdf");
  writeFileSync(source, "%PDF-1.4\n% paper\n");
  const { openWiredLibrary } = await import("../../src/main/library-wiring.js");
  const { createReadingPipeline } = await import(
    "../../src/main/reading-pipeline-wiring.js"
  );
  const { settingsAiCommandHandlers } = await import(
    "../../src/main/settings-ai-wiring.js"
  );
  const { settingsCommandHandlers } = await import(
    "../../src/main/settings-wiring.js"
  );
  const main = openWiredLibrary(path.join(root, "data"));
  if (main.storage === null) {
    throw new Error("storage missing");
  }
  const storage = main.storage;
  const host = createSettingsEgressHost({ storage });
  const pipeline = createReadingPipeline(main, { egress: host });
  if (pipeline.ports === null) {
    throw new Error("ports missing");
  }
  const ports = pipeline.ports;
  const ai = settingsAiCommandHandlers(storage, host);
  const settings = settingsCommandHandlers(storage, host);
  await saveAi(ai, "multimodal");
  await saveAi(ai, "translation");
  setLoopBudget(storage, input.translationRequests);
  const imported = await main.handlers.importDropped(source);
  if (!imported.ok || !("entry" in imported.value)) {
    throw new Error("import failed");
  }
  const documentId = imported.value.entry.id;
  const extracts: Array<{
    requestId: string;
    documentId: string;
    page: number;
  }> = [];
  const blockEvents: unknown[] = [];
  picked.windows = [extractWindow(extracts, blockEvents)];
  const notices: string[] = [];
  host.subscribeConsentRequired((payload) => {
    notices.push(payload.requestId);
  });
  const calls = { recognition: 0, translation: 0 };
  const originalFetch = globalThis.fetch;
  globalThis.fetch = stubProviderFetch(calls);
  const pumping = { stop: false };
  const pump = pumpExtracts(ports.extract, extracts, pumping);
  try {
    if (input.expectBudgetExhausted === true) {
      expect(
        await pipeline.ingest.startDocument({ documentId, pageCount: 1 }),
      ).toEqual({
        ok: false,
        error: { code: "budget_exhausted", retryable: false },
      });
    } else {
      await drivePipeline(pipeline, settings, documentId, notices);
    }
    pumping.stop = true;
    await pump;
    return {
      adoptedPages: countRows(storage, "doc_adopted_pages"),
      translationBlocks: countRows(storage, "tr_blocks"),
      recognitionCalls: calls.recognition,
      translationCalls: calls.translation,
      blockEvents,
      close() {
        pipeline.close();
        main.close();
        globalThis.fetch = originalFetch;
        picked.windows = [];
        rmSync(root, { recursive: true, force: true });
      },
    };
  } catch (error) {
    pumping.stop = true;
    await pump;
    pipeline.close();
    main.close();
    globalThis.fetch = originalFetch;
    picked.windows = [];
    rmSync(root, { recursive: true, force: true });
    throw error;
  }
}

async function drivePipeline(
  pipeline: {
    readonly ingest: {
      startDocument: (input: {
        readonly documentId: string;
        readonly pageCount?: number;
      }) => Promise<unknown>;
      resumeDocument: (input: {
        readonly documentId: string;
      }) => Promise<unknown>;
      whenIdle: (documentId: string) => Promise<void>;
    };
  },
  settings: ReadonlyMap<
    string,
    (payload: unknown, context: IpcCommandContext) => unknown
  >,
  documentId: string,
  notices: string[],
): Promise<void> {
  const started = await pipeline.ingest.startDocument({
    documentId,
    pageCount: 1,
  });
  if (
    typeof started === "object" &&
    started !== null &&
    "ok" in started &&
    started.ok === true
  ) {
    await pipeline.ingest.whenIdle(documentId);
  } else {
    expect(started).toMatchObject({
      ok: false,
      error: { code: "consent_required" },
    });
  }
  for (let step = 0; step < 6; step += 1) {
    const requestId = notices.shift();
    if (requestId === undefined) {
      return;
    }
    expect(
      await settings.get("settings.answerEgressConsent")?.(
        { requestId, granted: true },
        context,
      ),
    ).toMatchObject({ ok: true });
    await pipeline.ingest.whenIdle(documentId);
  }
}

async function pumpExtracts(
  extract: { submit: (payload: unknown) => Promise<unknown> },
  extracts: Array<{ requestId: string; documentId: string; page: number }>,
  pumping: { stop: boolean },
): Promise<void> {
  const seen = new Set<string>();
  while (!pumping.stop) {
    for (const request of extracts) {
      if (seen.has(request.requestId)) {
        continue;
      }
      seen.add(request.requestId);
      await extract.submit({
        requestId: request.requestId,
        documentId: request.documentId,
        page: request.page,
        pageCount: 1,
        ok: true,
        assetId: "pageimg-1",
        mimeType: "image/png",
        textLayer: "trusted",
        glyphs: [],
        spans: [],
      });
    }
    await sleep(5);
  }
}

function extractWindow(
  extracts: Array<{ requestId: string; documentId: string; page: number }>,
  blockEvents: unknown[],
) {
  return {
    isDestroyed: () => false,
    webContents: {
      isDestroyed: () => false,
      isLoading: () => false,
      send(channel: string, payload: unknown) {
        if (
          channel === "pdfExtract.onExtractPage" &&
          isExtractRequest(payload)
        ) {
          extracts.push(payload);
        }
        if (channel === "translation.onBlockChanged") {
          blockEvents.push(payload);
        }
      },
      executeJavaScript() {
        return Promise.resolve(Uint8Array.from([137, 80, 78, 71, 13, 10]));
      },
    },
  };
}

function isExtractRequest(
  payload: unknown,
): payload is { requestId: string; documentId: string; page: number } {
  return (
    typeof payload === "object" &&
    payload !== null &&
    "requestId" in payload &&
    "documentId" in payload &&
    "page" in payload &&
    typeof payload.requestId === "string" &&
    typeof payload.documentId === "string" &&
    typeof payload.page === "number"
  );
}

function stubProviderFetch(calls: {
  recognition: number;
  translation: number;
}): typeof fetch {
  return (_input, init) => {
    const body = typeof init?.body === "string" ? init.body : "";
    const recognition = body.includes("image_url");
    if (recognition) {
      calls.recognition += 1;
    } else {
      calls.translation += 1;
    }
    const content = recognition
      ? JSON.stringify({
          page: 1,
          blocks: [
            {
              kind: "paragraph",
              text: "Hello.",
              latex: null,
              bbox: { x: 0.1, y: 0.1, width: 0.4, height: 0.05 },
            },
          ],
        })
      : "你好。";
    return Promise.resolve(
      new Response(
        JSON.stringify({
          choices: [{ message: { content } }],
          usage: { total_tokens: 9 },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );
  };
}

function saveAi(
  ai: ReadonlyMap<
    string,
    (payload: unknown, context: IpcCommandContext) => unknown
  >,
  capability: "multimodal" | "translation",
): unknown {
  return ai.get("settings.saveAiService")?.(
    {
      capability,
      vendorId: "vendor-a",
      format: "openai-chat",
      baseUrl: "https://api.example.test/v1",
      modelId: "model-a",
      allowedHosts: ["api.example.test"],
      secret: "oitest_ai_service_key",
    },
    context,
  );
}

function setLoopBudget(
  storage: Parameters<typeof createDesktopBudget>[0],
  translationRequests: number,
): void {
  createDesktopBudget(storage).setBudgetLimits({
    limits: {
      mode: "limited",
      totalAmount: null,
      windows: { document: null, day: null, month: null },
      accounts: [
        accountCap("multimodal", 20),
        accountCap("translation", translationRequests),
      ],
    },
    prices: [],
  });
}

function accountCap(capability: string, requests: number) {
  return {
    vendorId: "vendor-a",
    capability,
    caps: {
      amount: null,
      requests,
      pages: 100,
      tokens: 100_000,
      windows: { document: null, day: null, month: null },
    },
  };
}

function countRows(
  storage: { queryAll: (sql: string) => readonly unknown[] },
  table: "doc_adopted_pages" | "tr_blocks",
): number {
  return storage.queryAll(`SELECT 1 AS n FROM ${table}`).length;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
