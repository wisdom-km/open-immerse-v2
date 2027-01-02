import type { DocumentId, Note, NoteId } from "@oi/contracts";
import type { Result } from "@oi/kernel";
import type { AppStorage } from "@oi/platform-node";

import { notesFailure, type NotesFailure } from "../domain/notes-failure.js";
import type { NotesRepository } from "../application/ports/notes-repository.js";
import { NOTE_COLUMNS, noteFromRow, noteValues } from "./sqlite-notes-rows.js";

export function createSqliteNotesRepository(
  storage: AppStorage,
): NotesRepository {
  return {
    findById(id) {
      return findById(storage, id);
    },
    listByDocument(documentId) {
      return listByDocument(storage, documentId);
    },
    listByIds(ids) {
      return listByIds(storage, ids);
    },
    insert(note) {
      return insertNote(storage, note);
    },
    update(note) {
      return updateNote(storage, note);
    },
    delete(id) {
      return deleteNote(storage, id);
    },
  };
}

function findById(
  storage: AppStorage,
  id: NoteId,
): Result<Note | null, NotesFailure> {
  try {
    const row = storage.query(
      `SELECT ${NOTE_COLUMNS} FROM nt_notes WHERE id = ?`,
      [id],
    );
    if (row === undefined) {
      return { ok: true, value: null };
    }
    const note = noteFromRow(row);
    if (note === undefined) {
      return { ok: false, error: notesFailure("rejected") };
    }
    return { ok: true, value: note };
  } catch {
    return { ok: false, error: notesFailure("rejected") };
  }
}

function listByDocument(
  storage: AppStorage,
  documentId: DocumentId,
): Result<readonly Note[], NotesFailure> {
  try {
    const rows = storage.queryAll(
      `SELECT ${NOTE_COLUMNS} FROM nt_notes WHERE document_id = ? ORDER BY created_at, id`,
      [documentId],
    );
    return parseRows(rows);
  } catch {
    return { ok: false, error: notesFailure("rejected") };
  }
}

function listByIds(
  storage: AppStorage,
  ids: readonly NoteId[],
): Result<readonly Note[], NotesFailure> {
  const found: Note[] = [];
  for (const id of ids) {
    const row = findById(storage, id);
    if (!row.ok) {
      return row;
    }
    if (row.value !== null) {
      found.push(row.value);
    }
  }
  return { ok: true, value: found };
}

function insertNote(
  storage: AppStorage,
  note: Note,
): Result<void, NotesFailure> {
  try {
    storage.execute(
      `INSERT INTO nt_notes (${NOTE_COLUMNS}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [...noteValues(note)],
    );
    return { ok: true, value: undefined };
  } catch {
    return { ok: false, error: notesFailure("rejected") };
  }
}

function updateNote(
  storage: AppStorage,
  note: Note,
): Result<void, NotesFailure> {
  try {
    storage.execute(
      `UPDATE nt_notes SET revision_id = ?, page = ?, block_id = ?, quote_exact = ?, quote_prefix = ?, quote_suffix = ?, bbox_json = ?, source_text_hash = ?, quote = ?, body = ?, tags_json = ?, anchor_status = ?, updated_at = ? WHERE id = ?`,
      [
        note.anchor.revisionId,
        note.anchor.page,
        note.anchor.blockId,
        note.anchor.quote.exact,
        note.anchor.quote.prefix ?? null,
        note.anchor.quote.suffix ?? null,
        note.anchor.bbox === null ? null : JSON.stringify(note.anchor.bbox),
        note.anchor.sourceTextHash,
        note.quote,
        note.body,
        JSON.stringify(note.tags),
        note.anchorStatus,
        note.updatedAt,
        note.id,
      ],
    );
    return { ok: true, value: undefined };
  } catch {
    return { ok: false, error: notesFailure("rejected") };
  }
}

function deleteNote(
  storage: AppStorage,
  id: NoteId,
): Result<void, NotesFailure> {
  try {
    storage.execute("DELETE FROM nt_notes WHERE id = ?", [id]);
    return { ok: true, value: undefined };
  } catch {
    return { ok: false, error: notesFailure("rejected") };
  }
}

function parseRows(
  rows: readonly Record<string, unknown>[],
): Result<readonly Note[], NotesFailure> {
  const notes: Note[] = [];
  for (const row of rows) {
    const note = noteFromRow(row);
    if (note === undefined) {
      return { ok: false, error: notesFailure("rejected") };
    }
    notes.push(note);
  }
  return { ok: true, value: notes };
}
