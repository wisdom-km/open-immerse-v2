import type { NoteId, NotesDeleteRequest } from "@oi/contracts";
import type { Result } from "@oi/kernel";

import { parseNoteId } from "../../domain/note.js";
import { notesFailure, type NotesFailure } from "../../domain/notes-failure.js";
import type { NotesRepository } from "../ports/notes-repository.js";

export type DeleteNote = (
  input: NotesDeleteRequest,
) => Result<{ readonly id: NoteId }, NotesFailure>;

export function createDeleteNote(repository: NotesRepository): DeleteNote {
  return (input) => deleteNote(repository, input);
}

function deleteNote(
  repository: NotesRepository,
  input: NotesDeleteRequest,
): Result<{ readonly id: NoteId }, NotesFailure> {
  const id = parseNoteId(input.id);
  if (id === undefined) {
    return { ok: false, error: notesFailure("rejected") };
  }
  const found = repository.findById(id);
  if (!found.ok) {
    return found;
  }
  if (found.value === null) {
    return { ok: false, error: notesFailure("not_found") };
  }
  const removed = repository.delete(id);
  if (!removed.ok) {
    return removed;
  }
  return { ok: true, value: { id } };
}
