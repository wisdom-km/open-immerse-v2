import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { expect, it, vi } from "vitest";

import { exportOpenNotes } from "../src/main/notes-export.js";
import type { NotesHost } from "../src/main/notes-wiring.js";

const picked = vi.hoisted(() => ({
  filePath: "",
  errors: [] as string[],
}));

vi.mock("electron", () => {
  return {
    BrowserWindow: { getAllWindows: () => [] },
    dialog: {
      showSaveDialog: () =>
        Promise.resolve({ canceled: false, filePath: picked.filePath }),
      showErrorBox: (_title: string, content: string) => {
        picked.errors.push(content);
      },
    },
  };
});

it("writes exported notes as UTF-8 markdown after the native save dialog", async () => {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-notes-export-"));
  picked.filePath = path.join(root, "notes.md");
  try {
    expect(
      await exportOpenNotes(host("# 笔记\n"), { documentId: "ab".repeat(32) }),
    ).toEqual({ ok: true });
    expect(readFileSync(picked.filePath, "utf8")).toBe("# 笔记\n");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

it("does not open the save dialog when no document is open", async () => {
  const show = vi.fn();
  expect(
    await exportOpenNotes(host("skip"), { documentId: undefined }),
  ).toEqual({ ok: false, reason: "no_document" });
  expect(show).not.toHaveBeenCalled();
});

it("returns write_failed when the chosen path is a directory", async () => {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-notes-export-dir-"));
  picked.filePath = path.join(root, "notes.md");
  picked.errors = [];
  mkdirSync(picked.filePath);
  try {
    await expect(
      exportOpenNotes(host("# 笔记\n"), { documentId: "ab".repeat(32) }),
    ).resolves.toEqual({ ok: false, reason: "write_failed" });
    expect(picked.errors).toEqual(["没有导出笔记"]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

function host(markdown: string): NotesHost {
  return {
    handlers: new Map(),
    reanchor() {
      return undefined;
    },
    exportMarkdown() {
      return Promise.resolve({ ok: true, value: { markdown } });
    },
    close() {
      return undefined;
    },
  };
}
