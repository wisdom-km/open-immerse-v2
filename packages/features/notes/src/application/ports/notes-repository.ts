import type { DocumentId, Note, NoteId } from "@oi/contracts";
import type { Result } from "@oi/kernel";

import type { NotesFailure } from "../../domain/notes-failure.js";

export type NotesRepository = {
  findById(id: NoteId): Result<Note | null, NotesFailure>;
  listByDocument(documentId: DocumentId): Result<readonly Note[], NotesFailure>;
  listByIds(ids: readonly NoteId[]): Result<readonly Note[], NotesFailure>;
  insert(note: Note): Result<void, NotesFailure>;
  update(note: Note): Result<void, NotesFailure>;
  delete(id: NoteId): Result<void, NotesFailure>;
  runAtomically<T>(work: () => T): T;
};
