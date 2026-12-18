import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { tmpdir } from "node:os";
import path from "node:path";

import { expect, it, vi } from "vitest";

import type { IpcCommandContext } from "../src/main/ipc/ipc-router.js";
import { darwinFileMenu, fileMenu } from "../src/main/library-menu.js";
import { openWiredLibrary, startLibrary } from "../src/main/library-wiring.js";
import {
  createMarkdownHost,
  markdownMigrationSources,
} from "../src/main/markdown-wiring.js";
import type { OpenFile, PathPick } from "@oi/feature-markdown/main";

import {
  classifyOpenTarget,
  createOpenTargetRouter,
  installRoutedLibraryOpens,
  type LibraryChannelResult,
} from "../src/main/open-target-router.js";

const picked = vi.hoisted(() => ({
  files: [] as string[],
  options: [] as unknown[],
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
      showOpenDialogSync(options: unknown) {
        picked.options.push(options);
        return picked.files;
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
  };
});

const context: IpcCommandContext = {
  requestId: "route",
  senderWebContentsId: 0,
};

it("classifies only a literal .md as markdown", () => {
  expect(classifyOpenTarget("/notes/a.md")).toBe("md");
  expect(classifyOpenTarget("C:\\notes\\a.md")).toBe("md");
  expect(classifyOpenTarget("/notes/a.pdf.md")).toBe("md");
  expect(classifyOpenTarget("/notes/a.MD")).toBe("not_markdown");
  expect(classifyOpenTarget("/notes/a.markdown")).toBe("not_markdown");
  expect(classifyOpenTarget("/notes/a.txt")).toBe("not_markdown");
  expect(classifyOpenTarget("/notes/a.pdf")).toBe("pdf");
  expect(classifyOpenTarget("/notes/a.PDF")).toBe("pdf");
  expect(classifyOpenTarget("/notes/a.md.pdf")).toBe("pdf");
});

it("keeps a single open command on the file menu", () => {
  expect(fileMenu.items.map((item) => item.label)).toEqual([
    "打开…",
    "返回文献库",
    "设置…",
  ]);
  expect(darwinFileMenu.items.map((item) => item.label)).toEqual([
    "打开…",
    "返回文献库",
  ]);
  expect(
    fileMenu.items.filter((item) => item.event === "oi-open-file"),
  ).toEqual([
    { label: "打开…", accelerator: "CmdOrCtrl+O", event: "oi-open-file" },
  ]);
});

it("sends dialog, drop, and recent through one router", async () => {
  const seen: unknown[] = [];
  let imports = 0;
  const choice: { current: PathPick } = {
    current: { kind: "chosen", filePath: "/notes/a.pdf" },
  };
  const openFile: OpenFile = (input) => {
    seen.push(input);
    return Promise.resolve({
      ok: false,
      error: { code: "not_found", message: "找不到文件" },
    });
  };
  const router = createOpenTargetRouter({
    importPdf() {
      imports += 1;
      return Promise.resolve({ ok: true, value: { duplicate: false } });
    },
    markdown: {
      openFile,
      holdPick(filePath) {
        seen.push({ held: filePath });
      },
    },
    pick: () => choice.current,
  });
  expect((await router.route({ kind: "dialog" })).kind).toBe("library");
  expect(
    (await router.route({ kind: "dropped", path: "/notes/a.md" })).kind,
  ).toBe("failed");
  expect(
    (await router.route({ kind: "dropped", path: "/notes/a.txt" })).kind,
  ).toBe("not_markdown");
  choice.current = { kind: "chosen", filePath: "/notes/b.md" };
  expect((await router.route({ kind: "dialog" })).kind).toBe("failed");
  expect((await router.route({ kind: "recent", recentId: "r1" })).kind).toBe(
    "failed",
  );
  expect(imports).toBe(1);
  expect(seen).toEqual([
    { kind: "dropped", path: "/notes/a.md" },
    { held: "/notes/b.md" },
    { kind: "dialog" },
    { kind: "recent", recentId: "r1" },
  ]);
});

it("imports a chosen pdf and does not call markdown open", async () => {
  await withLibrary(async ({ handlers, dataRoot }) => {
    const source = writePdf(dataRoot, "Paper.pdf");
    picked.files = [source];
    const result = await call(handlers, "library.import", {});
    expect(result.ok).toBe(true);
    expect(await libraryCount(handlers)).toBe(1);
    expect(tableCount(dataRoot, "lib_entries")).toBe(1);
    expect(tableCount(dataRoot, "md_recent")).toBe(0);
    expect(textOf(result)).not.toContain(dataRoot);
  });
});

it("returns cancelled for a chosen .md and does not write lib_entries", async () => {
  await withLibrary(async ({ handlers, dataRoot }) => {
    const source = writeText(dataRoot, "notes/paper.md", "# Hello\n");
    picked.files = [source];
    const before = await libraryCount(handlers);
    const result = await call(handlers, "library.import", {});
    expect(result).toEqual({
      ok: false,
      error: { code: "cancelled", retryable: false },
    });
    expect(await libraryCount(handlers)).toBe(before);
    expect(tableCount(dataRoot, "lib_entries")).toBe(before);
    expect(tableCount(dataRoot, "md_recent")).toBe(1);
    expect(textOf(result)).not.toContain(dataRoot);
    expect(textOf(result)).not.toContain("paper.md");
  });
});

it("returns cancelled for a dropped .md without a path in the body or result", async () => {
  await withLibrary(async ({ handlers, dataRoot }) => {
    const source = writeText(dataRoot, "notes/drop.md", "drop\n");
    const body: Record<string, never> = {};
    const result = await call(handlers, "library.importDropped", body, source);
    expect(body).toEqual({});
    expect(result).toEqual({
      ok: false,
      error: { code: "cancelled", retryable: false },
    });
    expect(await libraryCount(handlers)).toBe(0);
    expect(tableCount(dataRoot, "md_recent")).toBe(1);
    expect(textOf(result)).not.toContain(dataRoot);
    expect(textOf(result)).not.toContain(source);
  });
});

it("returns cancelled for other extensions and does not write lib_entries", async () => {
  await withLibrary(async ({ handlers, dataRoot }) => {
    const text = writeText(dataRoot, "notes/a.txt", "text\n");
    const markdown = writeText(dataRoot, "notes/a.markdown", "text\n");
    const upper = writeText(dataRoot, "notes/a.MD", "text\n");
    for (const filePath of [text, markdown, upper]) {
      const result = await call(
        handlers,
        "library.importDropped",
        {},
        filePath,
      );
      expect(result).toEqual({
        ok: false,
        error: { code: "cancelled", retryable: false },
      });
      expect(textOf(result)).not.toContain(dataRoot);
    }
    expect(await libraryCount(handlers)).toBe(0);
    expect(tableCount(dataRoot, "md_recent")).toBe(0);
    expect(tableCount(dataRoot, "lib_entries")).toBe(0);
  });
});

it("still imports a PDF whose extension is .PDF", async () => {
  await withLibrary(async ({ handlers, dataRoot }) => {
    const source = writePdf(dataRoot, "Paper.PDF");
    const result = await call(handlers, "library.importDropped", {}, source);
    expect(result.ok).toBe(true);
    expect(await libraryCount(handlers)).toBe(1);
    expect(textOf(result)).not.toContain(dataRoot);
  });
});

it("asks the system dialog for pdf and md", async () => {
  await withLibrary(async ({ handlers }) => {
    picked.files = [];
    picked.options = [];
    const result = await call(handlers, "library.import", {});
    expect(result).toEqual({
      ok: false,
      error: { code: "cancelled", retryable: false },
    });
    expect(picked.options).toEqual([
      {
        title: "打开文件",
        properties: ["openFile"],
        filters: [{ name: "PDF 或 Markdown", extensions: ["pdf", "md"] }],
      },
    ]);
  });
});

it("reopens a recent id on the same router and omits the absolute path", async () => {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-md-recent-"));
  const dataRoot = path.join(root, "data");
  const source = writeText(root, "notes/paper.md", "# Hello\n");
  const main = openWiredLibrary(
    dataRoot,
    undefined,
    markdownMigrationSources(),
  );
  const host = createMarkdownHost(main.storage, {
    maxBytes: 1024,
    debounceMs: 20,
  });
  const routed = installRoutedLibraryOpens(
    new Map(),
    (filePath) => main.handlers.importDropped(filePath),
    host,
    () => ({ kind: "chosen", filePath: source }),
  );
  try {
    const opened = await routed.commands.get("library.import")?.({}, context);
    expect(opened).toEqual({
      ok: false,
      error: { code: "cancelled", retryable: false },
    });
    const listed = host.listRecent();
    expect(listed.ok).toBe(true);
    if (!listed.ok) {
      return;
    }
    const item = listed.value[0];
    expect(item).toEqual({
      recentId: item?.recentId,
      fileName: "paper.md",
      folderName: "notes",
      missing: false,
    });
    const again = await routed.openRecent(item?.recentId ?? "");
    expect(again.kind).toBe("markdown");
    expect(host.getCapabilities()).toEqual({
      ok: true,
      value: { canWrite: false },
    });
    expect(textOf(listed)).not.toContain(root);
    expect(textOf(again)).not.toContain(root);
    expect(await listCount(main)).toBe(0);
  } finally {
    host.closeHost();
    main.close();
    rmSync(root, { recursive: true, force: true });
  }
});

type HandlerMap = ReturnType<typeof startLibrary>;

async function withLibrary(
  run: (input: {
    readonly handlers: HandlerMap;
    readonly dataRoot: string;
  }) => Promise<void>,
): Promise<void> {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-md-route-"));
  const dataRoot = path.join(root, "data");
  const handlers = startLibrary(dataRoot, () => undefined);
  const quit = picked.onQuit.splice(0);
  try {
    await run({ handlers, dataRoot });
  } finally {
    for (const listener of quit) {
      listener();
    }
    rmSync(root, { recursive: true, force: true });
  }
}

function writePdf(dataRoot: string, name: string): string {
  return writeText(path.dirname(dataRoot), name, "%PDF-1.4\n% paper\n");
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
): Promise<LibraryChannelResult> {
  const handler = handlers.get(channel);
  if (handler === undefined) {
    throw new Error("missing handler");
  }
  const reply = await handler(
    payload,
    droppedFilePath === undefined ? context : { ...context, droppedFilePath },
  );
  return reply as LibraryChannelResult;
}

async function libraryCount(handlers: HandlerMap): Promise<number> {
  const listed = await call(handlers, "library.list", { view: "all" });
  if (!listed.ok) {
    throw new Error("list failed");
  }
  const rows = listed.value;
  return Array.isArray(rows) ? rows.length : -1;
}

async function listCount(
  main: ReturnType<typeof openWiredLibrary>,
): Promise<number> {
  const listed = await main.handlers.list({ view: "all" });
  if (!listed.ok) {
    return -1;
  }
  return listed.value.length;
}

function tableCount(
  dataRoot: string,
  table: "lib_entries" | "md_recent",
): number {
  const database = new DatabaseSync(path.join(dataRoot, "db", "oi.sqlite"), {
    readOnly: true,
  });
  try {
    const sql =
      table === "lib_entries"
        ? "SELECT COUNT(*) AS n FROM lib_entries"
        : "SELECT COUNT(*) AS n FROM md_recent";
    const row = database.prepare(sql).get() as
      | { readonly n: number }
      | undefined;
    return row?.n ?? 0;
  } finally {
    database.close();
  }
}

function textOf(value: unknown): string {
  return JSON.stringify(value);
}
