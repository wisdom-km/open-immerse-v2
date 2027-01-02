import type { Note, NotesCreateRequest } from "@oi/contracts";
import type { Result } from "@oi/kernel";

import { createNoteRecord, formatUtc, parseNoteId } from "../../domain/note.js";
import { notesFailure, type NotesFailure } from "../../domain/notes-failure.js";
import type { NoteIds } from "../ports/note-ids.js";
import type { NotesClock } from "../ports/notes-clock.js";
import type { NotesRepository } from "../ports/notes-repository.js";

export type CreateNote = (
  input: NotesCreateRequest,
) => Result<Note, NotesFailure>;

export type CreateNoteDeps = Readonly<{
  repository: NotesRepository;
  clock: NotesClock;
  ids: NoteIds;
}>;

export function createCreateNote(deps: CreateNoteDeps): CreateNote {
  return (input) => createNote(deps, input);
}

function createNote(
  deps: CreateNoteDeps,
  input: NotesCreateRequest,
): Result<Note, NotesFailure> {
  const now = formatUtc(deps.clock.nowMs());
  const id = parseNoteId(deps.ids.next());
  if (now === undefined || id === undefined) {
    return { ok: false, error: notesFailure("rejected") };
  }
  const note = createNoteRecord({ id, draft: input, now });
  if (note === undefined) {
    return { ok: false, error: notesFailure("rejected") };
  }
  const written = deps.repository.insert(note);
  if (!written.ok) {
    return written;
  }
  return { ok: true, value: note };
}
