import { Buffer } from "node:buffer";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { expect, it, vi } from "vitest";

import type { AppStorage } from "@oi/platform-node";

import type { IpcCommandContext } from "../../src/main/ipc/ipc-router.js";
import { createSettingsEgressHost } from "../../src/main/settings-egress-host.js";
import { createDesktopBudget } from "../../src/main/budget-wiring.js";
import { createPageCountResolver } from "../../src/main/page-count-resolver.js";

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
  requestId: "page-count-restart",
  senderWebContentsId: 0,
};

it("continues remaining pages after restart instead of truncating to processed pages", async () => {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-page-count-restart-"));
  const source = path.join(root, "Paper.pdf");
  writeFileSync(source, "%PDF-1.4\n% paper\n");
  const dataRoot = path.join(root, "data");
  const originalFetch = globalThis.fetch;
  try {
    const first = await openSession(dataRoot);
    const imported = await first.main.handlers.importDropped(source);
    if (!imported.ok || !("entry" in imported.value)) {
      throw new Error("import failed");
    }
    const documentId = imported.value.entry.id;
    const extracts: ExtractRequest[] = [];
    picked.windows = [extractWindow(extracts)];
    const calls = { recognition: 0, translation: 0 };
    globalThis.fetch = stubProviderFetch(calls);
    const pumping = { stop: false };
    const pump = pumpExtracts(first.ports.extract, extracts, pumping, 5);
    try {
      await drivePipeline(first, documentId, 2);
      expect(countAdopted(first.storage)).toBe(2);
      expect(maxFactsPage(first.storage, documentId)).toBe(2);
    } finally {
      pumping.stop = true;
      await pump;
      first.close();
    }

    const second = await openSession(dataRoot);
    second.storage.execute(
      "DELETE FROM ing_document_page_counts WHERE document_id = ?",
      [documentId],
    );
    const restartedExtracts: ExtractRequest[] = [];
    picked.windows = [extractWindow(restartedExtracts)];
    const restartedPumping = { stop: false };
    const restartedPump = pumpExtracts(
      second.ports.extract,
      restartedExtracts,
      restartedPumping,
      5,
    );
    try {
      const counts = createPageCountResolver({
        storage: second.storage,
        extractor: second.ports.extractor,
      });
      expect(counts.recorded(documentId)).toBeUndefined();
      expect(await counts.resolve(documentId)).toBe(5);
      await drivePipeline(second, documentId);
      expect(countAdopted(second.storage)).toBe(5);
      expect(maxFactsPage(second.storage, documentId)).toBe(5);
    } finally {
      restartedPumping.stop = true;
      await restartedPump;
      second.close();
    }
  } finally {
    globalThis.fetch = originalFetch;
    picked.windows = [];
    rmSync(root, { recursive: true, force: true });
  }
}, 20_000);

type ExtractRequest = {
  requestId: string;
  documentId: string;
  page: number;
};

async function openSession(dataRoot: string) {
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
  const main = openWiredLibrary(dataRoot);
  if (main.storage === null) {
    throw new Error("storage missing");
  }
  const storage = main.storage;
  const host = createSettingsEgressHost({ storage });
  const pipeline = createReadingPipeline(main, { egress: host });
  if (pipeline.ports === null) {
    throw new Error("ports missing");
  }
  const ai = settingsAiCommandHandlers(storage, host);
  const settings = settingsCommandHandlers(storage, host);
  await saveAi(ai, "multimodal");
  await saveAi(ai, "translation");
  setLoopBudget(storage);
  return {
    main,
    storage,
    pipeline,
    ports: pipeline.ports,
    settings,
    host,
    close() {
      pipeline.close();
      main.close();
    },
  };
}

async function drivePipeline(
  session: Awaited<ReturnType<typeof openSession>>,
  documentId: string,
  pageCount?: number,
): Promise<void> {
  const notices: string[] = [];
  session.host.subscribeConsentRequired((payload) => {
    notices.push(payload.requestId);
  });
  const started = await session.pipeline.ingest.startDocument(
    pageCount === undefined ? { documentId } : { documentId, pageCount },
  );
  if (
    typeof started === "object" &&
    started !== null &&
    "ok" in started &&
    started.ok === true
  ) {
    await session.pipeline.ingest.whenIdle(documentId);
  } else {
    expect(started).toMatchObject({
      ok: false,
      error: { code: "consent_required" },
    });
  }
  for (let step = 0; step < 8; step += 1) {
    const requestId = notices.shift();
    if (requestId === undefined) {
      return;
    }
    expect(
      await session.settings.get("settings.answerEgressConsent")?.(
        { requestId, granted: true },
        context,
      ),
    ).toMatchObject({ ok: true });
    await session.pipeline.ingest.whenIdle(documentId);
  }
}

async function pumpExtracts(
  extract: { submit: (payload: unknown) => Promise<unknown> },
  extracts: ExtractRequest[],
  pumping: { stop: boolean },
  pageCount: number,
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
        pageCount,
        ok: true,
        assetId: `pageimg-${String(request.page)}`,
        mimeType: "image/png",
        textLayer: "trusted",
        glyphs: [],
        spans: [],
      });
    }
    await sleep(5);
  }
}

function extractWindow(extracts: ExtractRequest[]) {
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
      },
      executeJavaScript() {
        return Promise.resolve(Uint8Array.from([137, 80, 78, 71, 13, 10]));
      },
    },
  };
}

function isExtractRequest(payload: unknown): payload is ExtractRequest {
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
    const page = recognizedPage(body);
    const content = recognition
      ? JSON.stringify({
          page,
          blocks: [
            {
              kind: "paragraph",
              text: `Hello ${String(page)}.`,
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

function recognizedPage(body: string): number {
  const matched = /Recognize page (\d+)/.exec(body);
  return matched === null ? 1 : Number(matched[1]);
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
): void {
  createDesktopBudget(storage).setBudgetLimits({
    limits: {
      mode: "limited",
      totalAmount: null,
      windows: { document: null, day: null, month: null },
      accounts: [accountCap("multimodal"), accountCap("translation")],
    },
    prices: [],
  });
}

function accountCap(capability: string) {
  return {
    vendorId: "vendor-a",
    capability,
    caps: {
      amount: null,
      requests: 40,
      pages: 100,
      tokens: 100_000,
      windows: { document: null, day: null, month: null },
    },
  };
}

function countAdopted(storage: {
  queryAll: (sql: string) => readonly unknown[];
}): number {
  return storage.queryAll("SELECT 1 AS n FROM doc_adopted_pages").length;
}

function maxFactsPage(storage: AppStorage, documentId: string): number {
  const row = storage.query(
    "SELECT MAX(page) AS page FROM ing_page_facts WHERE document_id = ?",
    [documentId],
  );
  return typeof row?.page === "number" ? row.page : 0;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
