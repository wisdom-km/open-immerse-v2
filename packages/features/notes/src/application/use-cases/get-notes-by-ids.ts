import type { Note, NotesGetByIdsRequest } from "@oi/contracts";
import type { Result } from "@oi/kernel";

import { parseNoteId } from "../../domain/note.js";
import { notesFailure, type NotesFailure } from "../../domain/notes-failure.js";
import type { NotesRepository } from "../ports/notes-repository.js";

export type GetNotesByIds = (
  input: NotesGetByIdsRequest,
) => Result<readonly Note[], NotesFailure>;

export function createGetNotesByIds(
  repository: NotesRepository,
): GetNotesByIds {
  return (input) => getNotesByIds(repository, input);
}

function getNotesByIds(
  repository: NotesRepository,
  input: NotesGetByIdsRequest,
): Result<readonly Note[], NotesFailure> {
  const ids = [];
  const seen = new Set<string>();
  for (const raw of input.ids) {
    const id = parseNoteId(raw);
    if (id === undefined) {
      return { ok: false, error: notesFailure("rejected") };
    }
    if (seen.has(id)) {
      continue;
    }
    seen.add(id);
    ids.push(id);
  }
  return repository.listByIds(ids);
}
