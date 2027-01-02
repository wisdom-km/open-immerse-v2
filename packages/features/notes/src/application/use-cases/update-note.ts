import type { Note, NotesUpdateRequest } from "@oi/contracts";
import type { Result } from "@oi/kernel";

import { formatUtc, parseNoteId, updateNoteRecord } from "../../domain/note.js";
import { notesFailure, type NotesFailure } from "../../domain/notes-failure.js";
import type { NotesClock } from "../ports/notes-clock.js";
import type { NotesRepository } from "../ports/notes-repository.js";

export type UpdateNote = (
  input: NotesUpdateRequest,
) => Result<Note, NotesFailure>;

export function createUpdateNote(deps: {
  readonly repository: NotesRepository;
  readonly clock: NotesClock;
}): UpdateNote {
  return (input) => updateNote(deps, input);
}

function updateNote(
  deps: {
    readonly repository: NotesRepository;
    readonly clock: NotesClock;
  },
  input: NotesUpdateRequest,
): Result<Note, NotesFailure> {
  const id = parseNoteId(input.id);
  const now = formatUtc(deps.clock.nowMs());
  if (id === undefined || now === undefined) {
    return { ok: false, error: notesFailure("rejected") };
  }
  const found = deps.repository.findById(id);
  if (!found.ok) {
    return found;
  }
  if (found.value === null) {
    return { ok: false, error: notesFailure("not_found") };
  }
  const next = updateNoteRecord(
    found.value,
    {
      ...(input.body === undefined ? {} : { body: input.body }),
      ...(input.tags === undefined ? {} : { tags: input.tags }),
    },
    now,
  );
  if (next === undefined) {
    return { ok: false, error: notesFailure("rejected") };
  }
  const written = deps.repository.update(next);
  if (!written.ok) {
    return written;
  }
  return { ok: true, value: next };
}
