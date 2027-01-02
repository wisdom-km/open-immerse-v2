import type { AppStorage } from "@oi/platform-node";

import type { BibliographicFields } from "../domain/bibliographic-record.js";
import {
  parseLibraryEntryId,
  type LibraryEntryId,
} from "../domain/document-identity.js";
import {
  libraryFailure,
  type LibraryFailure,
} from "../domain/library-failure.js";
import type { LibraryBibliographicRead } from "../application/ports/library-repository.js";

type Outcome<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: LibraryFailure };

export function createSqliteBibliographicRead(
  storage: AppStorage,
): LibraryBibliographicRead {
  return {
    findBibliographicByIds(ids) {
      return findBibliographicByIds(storage, ids);
    },
  };
}

function findBibliographicByIds(
  storage: AppStorage,
  ids: readonly LibraryEntryId[],
): Outcome<readonly BibliographicFields[]> {
  if (ids.length === 0) {
    return { ok: true, value: [] };
  }
  try {
    const placeholders = ids.map(() => "?").join(", ");
    const rows = storage.queryAll(
      `SELECT e.id AS document_id, e.title AS title, b.authors AS authors, b.year AS year, b.doi AS doi, b.arxiv_id AS arxiv_id, b.arxiv_version AS arxiv_version
       FROM lib_entries AS e
       LEFT JOIN lib_bibliographic AS b ON b.document_id = e.id
       WHERE e.id IN (${placeholders})`,
      [...ids],
    );
    return parseRows(rows);
  } catch {
    return { ok: false, error: libraryFailure("rejected") };
  }
}

function parseRows(
  rows: readonly Record<string, unknown>[],
): Outcome<readonly BibliographicFields[]> {
  const parsed: BibliographicFields[] = [];
  for (const row of rows) {
    const item = parseRow(row);
    if (item === undefined) {
      return { ok: false, error: libraryFailure("rejected") };
    }
    parsed.push(item);
  }
  return { ok: true, value: parsed };
}

function parseRow(
  row: Record<string, unknown>,
): BibliographicFields | undefined {
  const documentId = readId(row.document_id);
  if (documentId === undefined || typeof row.title !== "string") {
    return undefined;
  }
  return {
    documentId,
    title: row.title,
    authors: row.authors ?? null,
    year: row.year ?? null,
    doi: row.doi ?? null,
    arxivId: row.arxiv_id ?? null,
    arxivVersion: row.arxiv_version ?? null,
  };
}

function readId(value: unknown): LibraryEntryId | undefined {
  if (typeof value !== "string") {
    return undefined;
  }
  return parseLibraryEntryId(value);
}
