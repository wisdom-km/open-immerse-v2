import { writeFileSync } from "node:fs";

import { BrowserWindow, dialog } from "electron";

import type { NotesHost } from "./notes-wiring.js";

export type NotesExportSession = {
  documentId: string | undefined;
};

export async function exportOpenNotes(
  notes: NotesHost,
  session: NotesExportSession,
): Promise<void> {
  const documentId = session.documentId;
  if (documentId === undefined) {
    return;
  }
  const picked = await saveMarkdownPath();
  if (picked === undefined) {
    return;
  }
  const exported = await notes.exportMarkdown(documentId);
  if (!exported.ok) {
    return;
  }
  writeFileSync(picked, exported.value.markdown, "utf8");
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
