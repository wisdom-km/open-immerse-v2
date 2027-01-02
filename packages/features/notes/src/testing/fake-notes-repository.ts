import type { DocumentId, Note, NoteId } from "@oi/contracts";
import type { Result } from "@oi/kernel";

import { notesFailure, type NotesFailure } from "../domain/notes-failure.js";
import type { NotesRepository } from "../application/ports/notes-repository.js";

export function createFakeNotesRepository(): NotesRepository & {
  readonly notes: () => readonly Note[];
} {
  const rows: Note[] = [];
  return {
    notes() {
      return rows;
    },
    findById(id) {
      return { ok: true, value: rows.find((note) => note.id === id) ?? null };
    },
    listByDocument(documentId) {
      return {
        ok: true,
        value: rows.filter((note) => note.documentId === documentId),
      };
    },
    listByIds(ids) {
      const found: Note[] = [];
      for (const id of ids) {
        const note = rows.find((row) => row.id === id);
        if (note !== undefined) {
          found.push(note);
        }
      }
      return { ok: true, value: found };
    },
    insert(note) {
      if (rows.some((row) => row.id === note.id)) {
        return { ok: false, error: notesFailure("rejected") };
      }
      rows.push(note);
      return { ok: true, value: undefined };
    },
    update(note) {
      const index = rows.findIndex((row) => row.id === note.id);
      if (index < 0) {
        return { ok: false, error: notesFailure("not_found") };
      }
      rows[index] = note;
      return { ok: true, value: undefined };
    },
    delete(id: NoteId) {
      const index = rows.findIndex((row) => row.id === id);
      if (index < 0) {
        return { ok: false, error: notesFailure("not_found") };
      }
      rows.splice(index, 1);
      return { ok: true, value: undefined };
    },
    runAtomically(work) {
      const snapshot = rows.map((note) => ({ ...note }));
      try {
        return work();
      } catch (error) {
        rows.splice(0, rows.length, ...snapshot);
        throw error;
      }
    },
  };
}

export function unusedDocumentId(): DocumentId {
  return "ab".repeat(32) as DocumentId;
}

export type FakeResult<T> = Result<T, NotesFailure>;
