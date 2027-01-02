import type { NotesListRequest } from "@oi/contracts";
import type { Result } from "@oi/kernel";

import { parseDocumentId } from "../../domain/note.js";
import { notesFailure, type NotesFailure } from "../../domain/notes-failure.js";
import { toNoteView, type NoteView } from "../note-view.js";
import type { MarkdownRenderer } from "../ports/markdown-renderer.js";
import type { NotesRepository } from "../ports/notes-repository.js";

export type ListNotes = (
  input: NotesListRequest,
) => Result<readonly NoteView[], NotesFailure>;

export function createListNotes(deps: {
  readonly repository: NotesRepository;
  readonly markdown: MarkdownRenderer;
}): ListNotes {
  return (input) => listNotes(deps, input);
}

function listNotes(
  deps: {
    readonly repository: NotesRepository;
    readonly markdown: MarkdownRenderer;
  },
  input: NotesListRequest,
): Result<readonly NoteView[], NotesFailure> {
  const documentId = parseDocumentId(input.documentId);
  if (documentId === undefined) {
    return { ok: false, error: notesFailure("rejected") };
  }
  const listed = deps.repository.listByDocument(documentId);
  if (!listed.ok) {
    return listed;
  }
  return {
    ok: true,
    value: listed.value.map((note) => toNoteView(note, deps.markdown)),
  };
}
