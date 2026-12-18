import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { expect, it, vi } from "vitest";

import type { IpcCommandContext } from "../src/main/ipc/ipc-router.js";
import { startLibrary } from "../src/main/library-wiring.js";

const desk = vi.hoisted(() => ({
  files: [] as string[],
  revealed: [] as string[],
  opened: [] as string[],
  onQuit: [] as Array<() => void>,
  windows: [] as Array<{
    readonly webContents: {
      readonly id: number;
      send(channel: string, payload: unknown): void;
    };
    isDestroyed(): boolean;
  }>,
  sent: [] as unknown[],
}));

vi.mock("electron", () => {
  return {
    app: {
      on(event: string, listener: () => void) {
        if (event === "will-quit") {
          desk.onQuit.push(listener);
        }
      },
    },
    BrowserWindow: {
      getAllWindows() {
        return desk.windows;
      },
    },
    dialog: {
      showOpenDialogSync() {
        return desk.files;
      },
    },
    Menu: {
      setApplicationMenu() {
        return undefined;
      },
      buildFromTemplate: () => [],
    },
    protocol: {
      handle() {
        return undefined;
      },
    },
    shell: {
      showItemInFolder(filePath: string) {
        desk.revealed.push(filePath);
      },
      openExternal(url: string) {
        desk.opened.push(url);
        return Promise.resolve();
      },
    },
  };
});

const context: IpcCommandContext = {
  requestId: "md-ipc",
  senderWebContentsId: 7,
};

it("registers the ten markdown commands on the production map", async () => {
  await withLibrary(({ handlers }) => {
    for (const channel of markdownCommands) {
      expect(handlers.has(channel)).toBe(true);
    }
    return Promise.resolve();
  });
});

it("opens a chosen markdown file without images or an absolute path", async () => {
  await withLibrary(async ({ handlers, dataRoot, root }) => {
    const source = writeText(root, "notes/paper.md", "# Hello\n");
    desk.files = [source];
    const result = await call(handlers, "markdown.openFile", {});
    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(Object.keys(asRecord(result.value)).sort()).toEqual([
      "doc",
      "fileName",
      "links",
      "source",
      "title",
      "truncated",
    ]);
    expect(asRecord(result.value)).not.toHaveProperty("images");
    expect(textOf(result)).not.toContain(root);
    expect(textOf(result)).not.toContain(dataRoot);
    expect(textOf(result)).not.toContain(source);
  });
});

it("returns cancelled when the markdown dialog is dismissed", async () => {
  await withLibrary(async ({ handlers }) => {
    desk.files = [];
    const result = await call(handlers, "markdown.openFile", {});
    expect(result).toEqual({
      ok: false,
      error: { code: "cancelled", retryable: false },
    });
  });
});

it("opens a dropped markdown file from the preload path", async () => {
  await withLibrary(async ({ handlers, root }) => {
    const source = writeText(root, "notes/drop.md", "drop\n");
    const result = await call(handlers, "markdown.openFileDropped", {}, source);
    expect(result.ok).toBe(true);
    expect(textOf(result)).not.toContain(source);
    expect(asRecord(okValue(result))).not.toHaveProperty("images");
  });
});

it("returns invalid_payload when a dropped markdown path is missing", async () => {
  await withLibrary(async ({ handlers }) => {
    const result = await call(handlers, "markdown.openFileDropped", {});
    expect(result).toEqual({
      ok: false,
      error: { code: "invalid_payload", retryable: false },
    });
  });
});

it("reads an opened markdown file without images or an absolute path", async () => {
  await withLibrary(async ({ handlers, root }) => {
    const source = writeText(root, "notes/read.md", "# Title\n");
    desk.files = [source];
    const opened = await call(handlers, "markdown.openFile", {});
    const fileId = fileIdOf(opened);
    const result = await call(handlers, "markdown.readFile", {
      source: { kind: "file", fileId },
    });
    expect(result.ok).toBe(true);
    expect(asRecord(okValue(result))).not.toHaveProperty("images");
    expect(textOf(result)).not.toContain(root);
  });
});

it("lists capabilities and recent items, then removes a recent id", async () => {
  await withLibrary(async ({ handlers, root }) => {
    const source = writeText(root, "notes/recent.md", "recent\n");
    desk.files = [source];
    const opened = await call(handlers, "markdown.openFile", {});
    expect(opened.ok).toBe(true);
    expect(await call(handlers, "markdown.getCapabilities", {})).toEqual({
      ok: true,
      value: { canWrite: false },
    });
    const listed = await call(handlers, "markdown.listRecent", {});
    expect(listed.ok).toBe(true);
    expect(textOf(listed)).not.toContain(root);
    const recentId = recentIdOf(listed);
    expect(
      await call(handlers, "markdown.close", { fileId: fileIdOf(opened) }),
    ).toEqual({ ok: true, value: {} });
    expect(await call(handlers, "markdown.removeRecent", { recentId })).toEqual(
      {
        ok: true,
        value: {},
      },
    );
    const after = await call(handlers, "markdown.listRecent", {});
    expect(after).toEqual({ ok: true, value: [] });
    expect(textOf(after)).not.toContain(source);
  });
});

it("reveals an open markdown file and hides the path from the reply", async () => {
  await withLibrary(async ({ handlers, root }) => {
    const source = writeText(root, "notes/reveal.md", "reveal\n");
    desk.files = [source];
    desk.revealed = [];
    const opened = await call(handlers, "markdown.openFile", {});
    const fileId = fileIdOf(opened);
    const result = await call(handlers, "markdown.revealInFolder", { fileId });
    expect(result).toEqual({ ok: true, value: {} });
    expect(desk.revealed).toEqual([source]);
    expect(textOf(result)).not.toContain(source);
    expect(textOf(result)).not.toContain(root);
  });
});

it("returns not_found when revealInFolder has no open session", async () => {
  await withLibrary(async ({ handlers }) => {
    desk.revealed = [];
    const result = await call(handlers, "markdown.revealInFolder", {
      fileId: "missing-file",
    });
    expect(result).toEqual({
      ok: false,
      error: { code: "not_found", retryable: false },
    });
    expect(desk.revealed).toEqual([]);
  });
});

it("reveals a recent markdown file by recentId and hides the path from the reply", async () => {
  await withLibrary(async ({ handlers, root }) => {
    const source = writeText(root, "notes/reveal-recent.md", "reveal\n");
    desk.files = [source];
    desk.revealed = [];
    const opened = await call(handlers, "markdown.openFile", {});
    expect(opened.ok).toBe(true);
    const listed = await call(handlers, "markdown.listRecent", {});
    const recentId = recentIdOf(listed);
    const result = await call(handlers, "markdown.revealRecentInFolder", {
      recentId,
    });
    expect(result).toEqual({ ok: true, value: {} });
    expect(desk.revealed).toEqual([source]);
    expect(textOf(result)).not.toContain(source);
    expect(textOf(result)).not.toContain(root);
  });
});

it("returns not_found when revealRecentInFolder has an unknown recentId", async () => {
  await withLibrary(async ({ handlers }) => {
    desk.revealed = [];
    const result = await call(handlers, "markdown.revealRecentInFolder", {
      recentId: "missing-recent",
    });
    expect(result).toEqual({
      ok: false,
      error: { code: "not_found", retryable: false },
    });
    expect(desk.revealed).toEqual([]);
  });
});

it("reveals a recent markdown file after the session is closed", async () => {
  await withLibrary(async ({ handlers, root }) => {
    const source = writeText(root, "notes/reveal-closed.md", "reveal\n");
    desk.files = [source];
    desk.revealed = [];
    const opened = await call(handlers, "markdown.openFile", {});
    const fileId = fileIdOf(opened);
    const listed = await call(handlers, "markdown.listRecent", {});
    const recentId = recentIdOf(listed);
    expect(await call(handlers, "markdown.close", { fileId })).toEqual({
      ok: true,
      value: {},
    });
    const result = await call(handlers, "markdown.revealRecentInFolder", {
      recentId,
    });
    expect(result).toEqual({ ok: true, value: {} });
    expect(desk.revealed).toEqual([source]);
    expect(textOf(result)).not.toContain(source);
    expect(textOf(result)).not.toContain(root);
  });
});

it("returns not_found when revealInFolder is given a recentId as fileId", async () => {
  await withLibrary(async ({ handlers, root }) => {
    const source = writeText(root, "notes/reveal-mix.md", "reveal\n");
    desk.files = [source];
    desk.revealed = [];
    const opened = await call(handlers, "markdown.openFile", {});
    expect(opened.ok).toBe(true);
    const listed = await call(handlers, "markdown.listRecent", {});
    const recentId = recentIdOf(listed);
    const result = await call(handlers, "markdown.revealInFolder", {
      fileId: recentId,
    });
    expect(result).toEqual({
      ok: false,
      error: { code: "not_found", retryable: false },
    });
    expect(desk.revealed).toEqual([]);
  });
});

it("rejects file, javascript, and data urls without opening a browser", async () => {
  await withLibrary(async ({ handlers }) => {
    desk.opened = [];
    for (const url of [
      "file:///tmp/note.md",
      "javascript:alert(1)",
      "data:text/html,hi",
    ]) {
      const result = await call(handlers, "markdown.openExternal", { url });
      expect(result).toEqual({
        ok: false,
        error: { code: "rejected", retryable: false },
      });
    }
    expect(desk.opened).toEqual([]);
  });
});

it("opens http, https, and mailto urls after the scheme check", async () => {
  await withLibrary(async ({ handlers }) => {
    desk.opened = [];
    for (const url of [
      "https://example.com/paper",
      "HTTP://example.com/paper",
      "mailto:reader@example.com",
    ]) {
      const result = await call(handlers, "markdown.openExternal", { url });
      expect(result).toEqual({ ok: true, value: {} });
    }
    expect(desk.opened).toEqual([
      "https://example.com/paper",
      "HTTP://example.com/paper",
      "mailto:reader@example.com",
    ]);
  });
});

it("sends a later file event to the window that opened the file", async () => {
  await withLibrary(async ({ handlers, root }) => {
    desk.sent = [];
    desk.windows = [
      {
        isDestroyed() {
          return false;
        },
        webContents: {
          id: 7,
          send(_channel: string, payload: unknown) {
            desk.sent.push(payload);
          },
        },
      },
    ];
    const source = writeText(root, "notes/watch.md", "# One\n");
    desk.files = [source];
    const opened = await call(handlers, "markdown.openFile", {});
    expect(opened.ok).toBe(true);
    writeFileSync(source, "# Two\n");
    await waitFor(() => desk.sent.length > 0);
    expect(desk.sent.length).toBeGreaterThan(0);
    for (const payload of desk.sent) {
      expect(textOf(payload)).not.toContain(root);
      expect(textOf(payload)).not.toContain(source);
      expect(asRecord(payload)).not.toHaveProperty("path");
    }
  });
});

const markdownCommands = [
  "markdown.openFile",
  "markdown.openFileDropped",
  "markdown.close",
  "markdown.listRecent",
  "markdown.getCapabilities",
  "markdown.readFile",
  "markdown.removeRecent",
  "markdown.revealInFolder",
  "markdown.revealRecentInFolder",
  "markdown.openExternal",
] as const;

type HandlerMap = ReturnType<typeof startLibrary>;

type CommandReply =
  | { readonly ok: true; readonly value: unknown }
  | {
      readonly ok: false;
      readonly error: { readonly code: string; readonly retryable: boolean };
    };

async function withLibrary(
  run: (input: {
    readonly handlers: HandlerMap;
    readonly dataRoot: string;
    readonly root: string;
  }) => Promise<void>,
): Promise<void> {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-md-ipc-"));
  const dataRoot = path.join(root, "data");
  desk.files = [];
  desk.revealed = [];
  desk.opened = [];
  const handlers = startLibrary(dataRoot, () => undefined);
  const quit = desk.onQuit.splice(0);
  try {
    await run({ handlers, dataRoot, root });
  } finally {
    for (const listener of quit) {
      listener();
    }
    rmSync(root, { recursive: true, force: true });
  }
}

function writeText(root: string, name: string, text: string): string {
  const filePath = path.join(root, name);
  mkdirSync(path.dirname(filePath), { recursive: true });
  writeFileSync(filePath, text);
  return filePath;
}

async function call(
  handlers: HandlerMap,
  channel: string,
  payload: unknown,
  droppedFilePath?: string,
): Promise<CommandReply> {
  const handler = handlers.get(channel);
  if (handler === undefined) {
    throw new Error("missing handler");
  }
  const reply = await handler(
    payload,
    droppedFilePath === undefined ? context : { ...context, droppedFilePath },
  );
  return reply as CommandReply;
}

function okValue(result: CommandReply): unknown {
  if (!result.ok) {
    throw new Error("expected success");
  }
  return result.value;
}

function fileIdOf(result: CommandReply): string {
  const source = asRecord(okValue(result)).source;
  const fileId = asRecord(source).fileId;
  if (typeof fileId !== "string") {
    throw new Error("missing fileId");
  }
  return fileId;
}

function recentIdOf(result: CommandReply): string {
  const rows = okValue(result);
  if (!Array.isArray(rows) || rows[0] === undefined) {
    throw new Error("missing recent");
  }
  const recentId = asRecord(rows[0]).recentId;
  if (typeof recentId !== "string") {
    throw new Error("missing recentId");
  }
  return recentId;
}

function asRecord(value: unknown): Record<string, unknown> {
  if (typeof value !== "object" || value === null) {
    throw new Error("expected object");
  }
  return value as Record<string, unknown>;
}

function textOf(value: unknown): string {
  return JSON.stringify(value);
}

async function waitFor(ready: () => boolean): Promise<void> {
  const started = Date.now();
  while (!ready()) {
    if (Date.now() - started > 2000) {
      throw new Error("timed out");
    }
    await new Promise((resolve) => {
      setTimeout(resolve, 20);
    });
  }
}
