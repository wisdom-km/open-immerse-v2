import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { expect, it, vi } from "vitest";

import type { IpcCommandContext } from "../src/main/ipc/ipc-router.js";
import { ipcRegistry } from "../src/main/ipc/registry.generated.js";
import { startLibrary } from "../src/main/library-wiring.js";
import {
  cancelDocumentChannel,
  startDocumentChannel,
} from "../src/main/ingest-wiring.js";
import {
  getBlocksChannel,
  retranslateBlockChannel,
} from "../src/main/translation-wiring.js";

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
    dialog: { showOpenDialogSync: () => picked.files },
    Menu: {
      setApplicationMenu: () => undefined,
      buildFromTemplate: () => [],
    },
    safeStorage: {
      isEncryptionAvailable() {
        return false;
      },
    },
  };
});

const context: IpcCommandContext = {
  requestId: "pipeline",
  senderWebContentsId: 0,
};

it("assembles unexposed pipeline handlers and cleans them up on quit", async () => {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-reading-pipeline-"));
  const source = path.join(root, "Paper.pdf");
  writeFileSync(source, "%PDF-1.4\n% paper\n");
  picked.files = [source];
  const handlers = startLibrary(path.join(root, "data"), () => undefined);
  const quit = picked.onQuit.splice(0);
  try {
    expect(handlers.has(startDocumentChannel)).toBe(true);
    expect(handlers.has(cancelDocumentChannel)).toBe(true);
    expect(handlers.has(getBlocksChannel)).toBe(true);
    expect(handlers.has(retranslateBlockChannel)).toBe(true);
    expect(handlers.has("settings.getEgressPromptEnabled")).toBe(true);
    expect(
      ipcRegistry.some((entry) => entry.channel === startDocumentChannel),
    ).toBe(false);
    expect(
      ipcRegistry.some(
        (entry) => entry.channel === "settings.getEgressPromptEnabled",
      ),
    ).toBe(false);
    expect(await call(handlers, "settings.getEgressPromptEnabled", {})).toEqual(
      {
        ok: true,
        value: { enabled: true },
      },
    );
    const imported = await call(handlers, "library.import", {});
    expect(imported.ok).toBe(true);
    const id = entryId(imported);
    expect(
      await call(handlers, startDocumentChannel, { documentId: id }),
    ).toMatchObject({
      ok: true,
      value: { jobId: "pipeline-1", reusedBlocks: 0, queuedBlocks: 0 },
    });
    expect(
      await call(handlers, startDocumentChannel, {
        documentId: "ab".repeat(32),
      }),
    ).toEqual({
      ok: false,
      error: { code: "not_found", retryable: false },
    });
    expect(
      await call(handlers, getBlocksChannel, {
        documentId: id,
        revisionId: "rev-missing",
      }),
    ).toEqual({
      ok: false,
      error: { code: "not_found", retryable: false },
    });
  } finally {
    for (const listener of quit) {
      listener();
    }
    rmSync(root, { recursive: true, force: true });
  }
});

it("keeps startLibrary handlers after a failed data root open", async () => {
  const handlers = startLibrary("", () => undefined);
  const quit = picked.onQuit.splice(0);
  try {
    expect(await call(handlers, "settings.getEgressPromptEnabled", {})).toEqual(
      {
        ok: false,
        error: { code: "handler_threw", retryable: true },
      },
    );
    expect(
      await call(handlers, startDocumentChannel, {
        documentId: "ab".repeat(32),
      }),
    ).toEqual({
      ok: false,
      error: { code: "not_found", retryable: false },
    });
  } finally {
    for (const listener of quit) {
      listener();
    }
  }
});

async function call(
  handlers: ReturnType<typeof startLibrary>,
  channel: string,
  payload: unknown,
): Promise<{ ok: boolean; value?: unknown; error?: unknown }> {
  const handler = handlers.get(channel);
  if (handler === undefined) {
    throw new Error(`missing ${channel}`);
  }
  return (await handler(payload, context)) as {
    ok: boolean;
    value?: unknown;
    error?: unknown;
  };
}

function entryId(result: { ok: boolean; value?: unknown }): string {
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
    throw new Error("import id missing");
  }
  return result.value.entry.id;
}
