import type { MdDocument, Note } from "@oi/contracts";

import type { MarkdownRenderer } from "./ports/markdown-renderer.js";

export type NoteView = Readonly<{
  note: Note;
  bodyDoc: MdDocument;
}>;

export function toNoteView(note: Note, markdown: MarkdownRenderer): NoteView {
  return {
    note,
    bodyDoc: markdown.render(note.body, "note"),
  };
}
