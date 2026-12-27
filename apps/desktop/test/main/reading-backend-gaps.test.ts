import { Buffer } from "node:buffer";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { expect, it, vi } from "vitest";

import type { IpcCommandContext } from "../../src/main/ipc/ipc-router.js";
import { createDesktopBudget } from "../../src/main/budget-wiring.js";
import type { ReadingPipeline } from "../../src/main/reading-pipeline-wiring.js";
import { createSettingsEgressHost } from "../../src/main/settings-egress-host.js";

const picked = vi.hoisted(() => ({
  windows: [] as Array<{
    isDestroyed: () => boolean;
    webContents: {
      isDestroyed: () => boolean;
      isLoading: () => boolean;
      send: (channel: string, payload: unknown) => void;
    };
  }>,
  blocks: [] as unknown[],
  consent: [] as unknown[],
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
  requestId: "backend-gaps",
  senderWebContentsId: 0,
};

it("returns provider_not_configured from startDocument when AI is unset", async () => {
  const session = await openSession({ configureAi: false });
  try {
    expect(
      await session.pipeline.ingest.startDocument({
        documentId: session.documentId,
        pageCount: 1,
      }),
    ).toEqual({
      ok: false,
      error: { code: "provider_not_configured", retryable: false },
    });
  } finally {
    session.close();
  }
});

it("returns consent_required and resumes after granted egress consent", async () => {
  const session = await openSession({ configureAi: true, pump: true });
  try {
    const notices: string[] = [];
    session.host.subscribeConsentRequired((payload) => {
      notices.push(payload.requestId);
    });
    expect(
      await session.pipeline.ingest.startDocument({
        documentId: session.documentId,
        pageCount: 1,
      }),
    ).toEqual({
      ok: false,
      error: { code: "consent_required", retryable: false },
    });
    expect(notices.length).toBeGreaterThan(0);
    expect(
      await session.pipeline.ingest.startDocument({
        documentId: session.documentId,
        pageCount: 1,
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "consent_required" },
    });
    expect(
      await session.settings.get("settings.answerEgressConsent")?.(
        { requestId: notices[0] ?? "", granted: true },
        context,
      ),
    ).toMatchObject({ ok: true });
    await session.pipeline.ingest.whenIdle(session.documentId);
    expect(
      await session.pipeline.ingest.resumeDocument({
        documentId: session.documentId,
      }),
    ).toMatchObject({ ok: true });
  } finally {
    session.close();
  }
}, 15_000);

it("returns egress_refused from startDocument after consent is refused", async () => {
  const session = await openSession({ configureAi: true });
  try {
    const notices: string[] = [];
    session.host.subscribeConsentRequired((payload) => {
      notices.push(payload.requestId);
    });
    expect(
      await session.pipeline.ingest.startDocument({
        documentId: session.documentId,
        pageCount: 1,
      }),
    ).toMatchObject({ error: { code: "consent_required" } });
    expect(
      await session.settings.get("settings.answerEgressConsent")?.(
        { requestId: notices[0] ?? "", granted: false },
        context,
      ),
    ).toMatchObject({ ok: true });
    expect(
      await session.pipeline.ingest.startDocument({
        documentId: session.documentId,
        pageCount: 1,
      }),
    ).toEqual({
      ok: false,
      error: { code: "egress_refused", retryable: false },
    });
  } finally {
    session.close();
  }
});

it("does not resume a dismissed document when the same vendor is later granted", async () => {
  const session = await openSession({ configureAi: true, pump: true });
  try {
    const notices: string[] = [];
    session.host.subscribeConsentRequired((payload) => {
      notices.push(payload.requestId);
    });
    expect(
      await session.pipeline.ingest.startDocument({
        documentId: session.documentId,
      }),
    ).toMatchObject({ error: { code: "consent_required" } });
    expect(
      await session.settings.get("settings.answerEgressConsent")?.(
        { requestId: notices[0] ?? "", granted: false },
        context,
      ),
    ).toMatchObject({ ok: true });
    session.storage.execute("DELETE FROM set_egress_consents");
    expect(
      await session.pipeline.ingest.startDocument({
        documentId: session.otherDocumentId,
      }),
    ).toMatchObject({ error: { code: "consent_required" } });
    expect(
      await session.settings.get("settings.answerEgressConsent")?.(
        { requestId: notices[1] ?? "", granted: true },
        context,
      ),
    ).toMatchObject({ ok: true });
    await waitForAdopted(session, session.otherDocumentId);
    expect(session.pipeline.ingest.lock.current(session.documentId)).toBe(
      undefined,
    );
    expect(adoptedCount(session, session.documentId)).toBe(0);
    expect(adoptedCount(session, session.otherDocumentId)).toBeGreaterThan(0);
  } finally {
    session.close();
  }
}, 15_000);

it("does not resume a document dismissed with Esc when the same vendor is later granted", async () => {
  const session = await openSession({ configureAi: true, pump: true });
  try {
    const notices: string[] = [];
    session.host.subscribeConsentRequired((payload) => {
      notices.push(payload.requestId);
    });
    expect(
      await session.pipeline.ingest.startDocument({
        documentId: session.documentId,
      }),
    ).toMatchObject({ error: { code: "consent_required" } });
    expect(
      await session.settings.get("settings.answerEgressConsent")?.(
        { requestId: notices[0] ?? "", granted: null },
        context,
      ),
    ).toMatchObject({ ok: true });
    expect(
      await session.pipeline.ingest.startDocument({
        documentId: session.otherDocumentId,
      }),
    ).toMatchObject({ error: { code: "consent_required" } });
    expect(
      await session.settings.get("settings.answerEgressConsent")?.(
        { requestId: notices[1] ?? "", granted: true },
        context,
      ),
    ).toMatchObject({ ok: true });
    await waitForAdopted(session, session.otherDocumentId);
    expect(session.pipeline.ingest.lock.current(session.documentId)).toBe(
      undefined,
    );
    expect(adoptedCount(session, session.documentId)).toBe(0);
    expect(adoptedCount(session, session.otherDocumentId)).toBeGreaterThan(0);
  } finally {
    session.close();
  }
}, 15_000);

it("resumes when consent is granted before startDocument returns", async () => {
  const session = await openSession({ configureAi: true, pump: true });
  try {
    session.host.subscribeConsentRequired((payload) => {
      void session.settings.get("settings.answerEgressConsent")?.(
        { requestId: payload.requestId, granted: true },
        context,
      );
    });
    await session.pipeline.ingest.startDocument({
      documentId: session.documentId,
    });
    await waitForAdopted(session, session.documentId);
    expect(adoptedCount(session, session.documentId)).toBeGreaterThan(0);
  } finally {
    session.close();
  }
}, 15_000);

it("does not emit a second consent dialog after the pipeline stops for consent", async () => {
  const session = await openSession({ configureAi: true, pump: true });
  try {
    const notices: string[] = [];
    session.host.subscribeConsentRequired((payload) => {
      notices.push(payload.requestId);
    });
    await session.pipeline.ingest.startDocument({
      documentId: session.documentId,
      pageCount: 1,
    });
    expect(
      await session.settings.get("settings.answerEgressConsent")?.(
        { requestId: notices[0] ?? "", granted: true },
        context,
      ),
    ).toMatchObject({ ok: true });
    expect(
      await session.settings.get("settings.withdrawEgressConsent")?.(
        { vendorId: "vendor-a" },
        context,
      ),
    ).toMatchObject({ ok: true });
    await waitForNotice(notices, 2);
    expect(
      await session.settings.get("settings.answerEgressConsent")?.(
        { requestId: notices[1] ?? "", granted: null },
        context,
      ),
    ).toMatchObject({ ok: true });
    await session.pipeline.ingest.whenIdle(session.documentId);
    await sleep(30);
    expect(notices).toHaveLength(2);
  } finally {
    session.close();
  }
}, 15_000);

it("maps retranslate egress ask and refuse onto consent_required and egress_refused", async () => {
  const session = await openSession({ configureAi: true });
  try {
    const retranslate = session.pipeline.ports?.retranslateBlock;
    if (retranslate === undefined) {
      throw new Error("retranslate missing");
    }
    const request = retranslateRequest(session.documentId);
    const notices: string[] = [];
    session.host.subscribeConsentRequired((payload) => {
      notices.push(payload.requestId);
    });
    expect(await retranslate(request)).toEqual({
      ok: false,
      error: { code: "consent_required" },
    });
    expect(
      await session.settings.get("settings.answerEgressConsent")?.(
        { requestId: notices[0] ?? "", granted: false },
        context,
      ),
    ).toMatchObject({ ok: true });
    expect(await retranslate(request)).toEqual({
      ok: false,
      error: { code: "egress_refused" },
    });
  } finally {
    session.close();
  }
});

it("emits onBlockChanged during retranslate after a successful translation", async () => {
  const session = await openSession({ configureAi: true, pump: true });
  try {
    await grantAndTranslate(session);
    const before = picked.blocks.length;
    const adopted = session.pipeline.ingest.adopter.listAdopted(
      session.documentId,
    );
    expect(adopted.ok).toBe(true);
    if (!adopted.ok || adopted.value[0] === undefined) {
      throw new Error("adopted page missing");
    }
    const page = adopted.value[0];
    const block = page.blocks[0];
    if (block === undefined) {
      throw new Error("adopted block missing");
    }
    const result = await session.pipeline.translation.retranslate({
      documentId: session.documentId,
      revisionId: page.revisionId,
      sourceBlockId: block.blockId,
    });
    expect(result).toMatchObject({ ok: true });
    expect(picked.blocks.length).toBeGreaterThan(before);
    expect(picked.blocks.at(-1)).toMatchObject({
      status: "success",
    });
    expect(
      picked.blocks.some(
        (item) =>
          typeof item === "object" &&
          item !== null &&
          "status" in item &&
          item.status === "retranslating",
      ),
    ).toBe(true);
  } finally {
    session.close();
  }
}, 15_000);

async function grantAndTranslate(
  session: Awaited<ReturnType<typeof openSession>>,
): Promise<void> {
  const notices: string[] = [];
  session.host.subscribeConsentRequired((payload) => {
    notices.push(payload.requestId);
  });
  await session.pipeline.ingest.startDocument({
    documentId: session.documentId,
    pageCount: 1,
  });
  for (let step = 0; step < 6; step += 1) {
    const requestId = notices.shift();
    if (requestId === undefined) {
      await session.pipeline.ingest.whenIdle(session.documentId);
      if (notices.length === 0) {
        return;
      }
      continue;
    }
    await session.settings.get("settings.answerEgressConsent")?.(
      { requestId, granted: true },
      context,
    );
    await session.pipeline.ingest.whenIdle(session.documentId);
  }
}

async function openSession(input: {
  readonly configureAi: boolean;
  readonly pump?: boolean;
}): Promise<{
  readonly documentId: string;
  readonly otherDocumentId: string;
  readonly storage: Parameters<typeof createDesktopBudget>[0];
  readonly pipeline: ReadingPipeline;
  readonly host: ReturnType<typeof createSettingsEgressHost>;
  readonly settings: ReadonlyMap<
    string,
    (payload: unknown, context: IpcCommandContext) => unknown
  >;
  readonly close: () => void;
}> {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-backend-gaps-"));
  const source = path.join(root, "Paper.pdf");
  const other = path.join(root, "Other.pdf");
  writeFileSync(source, "%PDF-1.4\n% paper\n");
  writeFileSync(other, "%PDF-1.4\n% other\n");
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
  const settings = settingsCommandHandlers(storage, host);
  if (input.configureAi) {
    const ai = settingsAiCommandHandlers(storage, host);
    await saveAi(ai, "multimodal");
    await saveAi(ai, "translation");
    setBudget(storage);
  }
  const imported = await main.handlers.importDropped(source);
  if (!imported.ok || !("entry" in imported.value)) {
    throw new Error("import failed");
  }
  const importedOther = await main.handlers.importDropped(other);
  if (!importedOther.ok || !("entry" in importedOther.value)) {
    throw new Error("second import failed");
  }
  const extracts: Array<{
    requestId: string;
    documentId: string;
    page: number;
  }> = [];
  picked.blocks = [];
  picked.windows = [extractWindow(extracts)];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = stubProviderFetch();
  const pumping = { stop: input.pump !== true };
  const pump =
    pipeline.ports === null
      ? Promise.resolve()
      : pumpExtracts(pipeline.ports.extract, extracts, pumping);
  return {
    documentId: imported.value.entry.id,
    otherDocumentId: importedOther.value.entry.id,
    storage,
    pipeline,
    host,
    settings,
    close() {
      pumping.stop = true;
      void pump;
      pipeline.close();
      main.close();
      globalThis.fetch = originalFetch;
      picked.windows = [];
      rmSync(root, { recursive: true, force: true });
    },
  };
}

function retranslateRequest(documentId: string) {
  return {
    documentId,
    revisionId: "rev-1",
    currentRevisionId: "rev-1",
    sourceBlockId: "b1",
    blockKind: "paragraph" as const,
    sourceText: "Hello.",
    jobId: "job-1",
    vendorId: "vendor-a",
    capability: "translation",
    providerId: "vendor-a",
    modelId: "model-a",
    targetLang: "zh-CN" as const,
    polish: false,
    contextBefore: "",
    contextAfter: "",
    signal: new AbortController().signal,
  };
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
) {
  return {
    isDestroyed: () => false,
    webContents: {
      isDestroyed: () => false,
      isLoading: () => false,
      send(channel: string, payload: unknown) {
        if (
          channel === "pdfExtract.onExtractPage" &&
          typeof payload === "object" &&
          payload !== null &&
          "requestId" in payload &&
          "documentId" in payload &&
          "page" in payload
        ) {
          extracts.push(
            payload as {
              requestId: string;
              documentId: string;
              page: number;
            },
          );
        }
        if (channel === "translation.onBlockChanged") {
          picked.blocks.push(payload);
        }
        if (channel === "settings.onEgressConsentRequired") {
          picked.consent.push(payload);
        }
      },
      executeJavaScript() {
        return Promise.resolve(Uint8Array.from([137, 80, 78, 71, 13, 10]));
      },
    },
  };
}

function stubProviderFetch(): typeof fetch {
  return (_input, init) => {
    const body = typeof init?.body === "string" ? init.body : "";
    const recognition = body.includes("image_url");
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

function setBudget(storage: Parameters<typeof createDesktopBudget>[0]): void {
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
      requests: 20,
      pages: 100,
      tokens: 100_000,
      windows: { document: null, day: null, month: null },
    },
  };
}

function adoptedCount(
  session: Awaited<ReturnType<typeof openSession>>,
  documentId: string,
): number {
  const adopted = session.pipeline.ingest.adopter.listAdopted(documentId);
  return adopted.ok ? adopted.value.length : 0;
}

async function waitForAdopted(
  session: Awaited<ReturnType<typeof openSession>>,
  documentId: string,
): Promise<void> {
  for (let step = 0; step < 80; step += 1) {
    if (adoptedCount(session, documentId) > 0) {
      return;
    }
    await sleep(25);
  }
  throw new Error("adopted page missing");
}

async function waitForNotice(
  notices: readonly string[],
  count: number,
): Promise<void> {
  for (let step = 0; step < 80; step += 1) {
    if (notices.length >= count) {
      return;
    }
    await sleep(25);
  }
  throw new Error("consent notice missing");
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
