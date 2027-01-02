import { writeFileSync } from "node:fs";

import { BrowserWindow, dialog } from "electron";

import type { NotesHost } from "./notes-wiring.js";

export type NotesExportSession = {
  documentId: string | undefined;
};

export type NotesExportResult =
  | { readonly ok: true }
  | {
      readonly ok: false;
      readonly reason:
        | "no_document"
        | "cancelled"
        | "export_failed"
        | "write_failed";
    };

export async function exportOpenNotes(
  notes: NotesHost,
  session: NotesExportSession,
): Promise<NotesExportResult> {
  const documentId = session.documentId;
  if (documentId === undefined) {
    return { ok: false, reason: "no_document" };
  }
  const picked = await saveMarkdownPath();
  if (picked === undefined) {
    return { ok: false, reason: "cancelled" };
  }
  const exported = await notes.exportMarkdown(documentId);
  if (!exported.ok) {
    return { ok: false, reason: "export_failed" };
  }
  try {
    writeFileSync(picked, exported.value.markdown, "utf8");
    return { ok: true };
  } catch {
    dialog.showErrorBox("导出笔记", "没有导出笔记");
    return { ok: false, reason: "write_failed" };
  }
}

async function saveMarkdownPath(): Promise<string | undefined> {
  const options = {
    title: "导出笔记",
    defaultPath: "notes.md",
    filters: [{ name: "Markdown", extensions: ["md"] }],
  };
  const win = BrowserWindow.getAllWindows()[0];
  const picked =
    win === undefined
      ? await dialog.showSaveDialog(options)
      : await dialog.showSaveDialog(win, options);
  if (picked.canceled) {
    return undefined;
  }
  return picked.filePath.length > 0 ? picked.filePath : undefined;
}
