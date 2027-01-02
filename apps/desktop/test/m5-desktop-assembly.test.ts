import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { tmpdir } from "node:os";
import path from "node:path";

import { expect, it, vi } from "vitest";

import type { IpcCommandContext } from "../src/main/ipc/ipc-router.js";
import { startLibrary } from "../src/main/library-wiring.js";

const picked = vi.hoisted(() => ({
  files: [] as string[],
  onQuit: [] as Array<() => void>,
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
    BrowserWindow: { getAllWindows: () => [] },
    dialog: {
      showOpenDialogSync: () => picked.files,
      showSaveDialog: () => Promise.resolve({ canceled: true }),
    },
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
  requestId: "m5",
  senderWebContentsId: 0,
};

const m5Channels = [
  "library.getBibliographicRecords",
  "notes.list",
  "notes.create",
  "notes.update",
  "notes.delete",
  "notes.reanchor",
  "notes.exportMarkdown",
  "notes.getNotesByIds",
  "qa.listSessions",
  "qa.getSession",
  "qa.ask",
  "qa.cancel",
  "qa.getSnapshot",
] as const;

it("registers the fourteen M5 IPC handlers on startLibrary", async () => {
  await withLibrary(async ({ handlers, id }) => {
    for (const channel of m5Channels) {
      expect(handlers.has(channel)).toBe(true);
    }
    expect(await call(handlers, "notes.list", { documentId: id })).toEqual({
      ok: true,
      value: [],
    });
    expect(
      await call(handlers, "library.getBibliographicRecords", {
        documentIds: [id],
      }),
    ).toMatchObject({ ok: true });
    expect(await call(handlers, "qa.listSessions", { documentId: id })).toEqual(
      {
        ok: true,
        value: [],
      },
    );
  });
});

it("refuses qa.ask with no network when the qa model is unconfigured", async () => {
  const fetchSpy = vi.spyOn(globalThis, "fetch");
  await withLibrary(async ({ handlers, id }) => {
    expect(await ask(handlers, id)).toEqual({
      ok: false,
      error: { code: "provider_not_configured", retryable: false },
    });
    expect(fetchSpy).not.toHaveBeenCalled();
  });
  fetchSpy.mockRestore();
});

it("refuses qa.ask with no network when egress consent is missing", async () => {
  const fetchSpy = vi.spyOn(globalThis, "fetch");
  await withLibrary(async ({ handlers, id }) => {
    await saveQa(handlers);
    expect(await ask(handlers, id)).toEqual({
      ok: false,
      error: { code: "consent_required", retryable: false },
    });
    expect(fetchSpy).not.toHaveBeenCalled();
  });
  fetchSpy.mockRestore();
});

it("refuses qa.ask with no network when the qa credential slot is tampered", async () => {
  const fetchSpy = vi.spyOn(globalThis, "fetch");
  await withLibrary(async ({ handlers, id, dataRoot }) => {
    await saveQa(handlers);
    const db = new DatabaseSync(path.join(dataRoot, "db", "oi.sqlite"));
    try {
      db.prepare(
        "UPDATE set_providers SET credential_slot = ? WHERE purpose = ?",
      ).run("ai_translation", "qa");
    } finally {
      db.close();
    }
    expect(await ask(handlers, id)).toEqual({
      ok: false,
      error: { code: "provider_not_configured", retryable: false },
    });
    expect(fetchSpy).not.toHaveBeenCalled();
  });
  fetchSpy.mockRestore();
});

it("refuses qa.ask with no network when the qa budget is exhausted", async () => {
  const fetchSpy = vi.spyOn(globalThis, "fetch");
  await withLibrary(async ({ handlers, id, dataRoot }) => {
    await saveQa(handlers);
    expect(
      await call(handlers, "settings.setEgressPromptEnabled", {
        enabled: false,
      }),
    ).toMatchObject({ ok: true });
    exhaustQaBudget(dataRoot);
    expect(await ask(handlers, id)).toEqual({
      ok: false,
      error: { code: "budget_exhausted", retryable: false },
    });
    expect(fetchSpy).not.toHaveBeenCalled();
  });
  fetchSpy.mockRestore();
});

async function saveQa(
  handlers: ReturnType<typeof startLibrary>,
): Promise<void> {
  expect(
    await call(handlers, "settings.saveAiService", {
      capability: "qa",
      vendorId: "vendor-qa",
      format: "openai-chat",
      baseUrl: "https://api.example.test/v1",
      modelId: "qa-model",
      allowedHosts: ["api.example.test"],
      secret: "oitest_qa_key",
    }),
  ).toMatchObject({ ok: true });
}

async function ask(
  handlers: ReturnType<typeof startLibrary>,
  documentId: string,
): Promise<{ ok: boolean; value?: unknown; error?: { code: string } }> {
  return call(handlers, "qa.ask", {
    documentId,
    question: "这篇论文讲什么？",
    context: { kind: "text", text: "", captions: [] },
  });
}

function exhaustQaBudget(dataRoot: string): void {
  const db = new DatabaseSync(path.join(dataRoot, "db", "oi.sqlite"));
  try {
    db.prepare(
      `INSERT INTO bud_limits (id, mode, total_amount, document_amount, day_amount, month_amount, accounts_json)
       VALUES (1, 'limited', NULL, NULL, NULL, NULL, ?)
       ON CONFLICT(id) DO UPDATE SET
         mode = excluded.mode,
         total_amount = excluded.total_amount,
         document_amount = excluded.document_amount,
         day_amount = excluded.day_amount,
         month_amount = excluded.month_amount,
         accounts_json = excluded.accounts_json`,
    ).run(
      JSON.stringify([
        {
          vendorId: "vendor-qa",
          capability: "qa",
          caps: {
            amount: null,
            requests: 0,
            pages: 200,
            tokens: 10000,
            windows: { document: null, day: null, month: null },
          },
        },
      ]),
    );
  } finally {
    db.close();
  }
}

async function withLibrary(
  work: (input: {
    readonly handlers: ReturnType<typeof startLibrary>;
    readonly id: string;
    readonly dataRoot: string;
  }) => Promise<void>,
): Promise<void> {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-m5-assembly-"));
  const source = path.join(root, "Paper.pdf");
  const dataRoot = path.join(root, "data");
  writeFileSync(source, "%PDF-1.4\n% paper\n");
  picked.files = [source];
  const handlers = startLibrary(dataRoot, () => undefined);
  const quit = picked.onQuit.splice(0);
  try {
    const imported = await call(handlers, "library.import", {});
    await work({ handlers, id: entryId(imported), dataRoot });
  } finally {
    for (const listener of quit) {
      listener();
    }
    rmSync(root, { recursive: true, force: true });
  }
}

async function call(
  handlers: ReturnType<typeof startLibrary>,
  channel: string,
  payload: unknown,
): Promise<{ ok: boolean; value?: unknown; error?: { code: string } }> {
  const handler = handlers.get(channel);
  if (handler === undefined) {
    throw new Error(channel);
  }
  return (await handler(payload, context)) as {
    ok: boolean;
    value?: unknown;
    error?: { code: string };
  };
}

function entryId(result: {
  readonly ok: boolean;
  readonly value?: unknown;
}): string {
  if (
    !result.ok ||
    typeof result.value !== "object" ||
    result.value === null ||
    !("entry" in result.value) ||
    typeof result.value.entry !== "object" ||
    result.value.entry === null ||
    !("id" in result.value.entry) ||
    typeof result.value.entry.id !== "string"
  ) {
    throw new Error("import");
  }
  return result.value.entry.id;
}
