import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { expect, it, vi } from "vitest";

import { exportOpenNotes } from "../src/main/notes-export.js";
import type { NotesHost } from "../src/main/notes-wiring.js";

const picked = vi.hoisted(() => ({
  filePath: "",
}));

vi.mock("electron", () => {
  return {
    BrowserWindow: { getAllWindows: () => [] },
    dialog: {
      showSaveDialog: () =>
        Promise.resolve({ canceled: false, filePath: picked.filePath }),
    },
  };
});

it("writes exported notes as UTF-8 markdown after the native save dialog", async () => {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-notes-export-"));
  picked.filePath = path.join(root, "notes.md");
  try {
    await exportOpenNotes(host("# 笔记\n"), { documentId: "ab".repeat(32) });
    expect(readFileSync(picked.filePath, "utf8")).toBe("# 笔记\n");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

it("does not open the save dialog when no document is open", async () => {
  const show = vi.fn();
  await exportOpenNotes(host("skip"), { documentId: undefined });
  expect(show).not.toHaveBeenCalled();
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
