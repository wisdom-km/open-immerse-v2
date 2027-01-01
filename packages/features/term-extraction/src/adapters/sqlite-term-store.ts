import type { AppStorage } from "@oi/platform-node";

import { normalizeTermKey } from "../domain/term-normalize.js";
import type { TermClock } from "../application/ports/term-clock.js";
import type {
  GlossaryEntry,
  StoredDocumentTerms,
  TermStore,
} from "../application/ports/term-store.js";
import {
  documentFromRows,
  glossaryFromRow,
  termFromRow,
} from "./sqlite-term-rows.js";

export function createSqliteTermStore(
  storage: AppStorage,
  clock: TermClock,
): TermStore {
  return {
    readDocument(documentId) {
      return readDocument(storage, documentId);
    },
    writeDocument(record) {
      writeDocument(storage, clock, record);
    },
    listLibraryGlossary() {
      return listGlossary(
        storage,
        "SELECT source, target, note FROM tx_glossary_library ORDER BY source",
      );
    },
    listDocumentGlossary(documentId) {
      return listGlossary(
        storage,
        "SELECT source, target, note FROM tx_glossary_document WHERE document_id = ? ORDER BY source",
        [documentId],
      );
    },
    readLibraryGlossary(source) {
      return readLibrary(storage, source);
    },
    readDocumentGlossary(documentId, source) {
      return readDocumentGlossary(storage, documentId, source);
    },
    insertLibraryGlossary(entry) {
      return insertLibrary(storage, entry);
    },
    insertDocumentGlossary(documentId, entry) {
      return insertDocument(storage, documentId, entry);
    },
    upsertLibraryGlossary(entry) {
      upsertLibrary(storage, entry);
    },
    upsertDocumentGlossary(documentId, entry) {
      upsertDocument(storage, documentId, entry);
    },
    updateLibraryGlossary(entry) {
      return updateLibrary(storage, entry);
    },
    updateDocumentGlossary(documentId, entry) {
      return updateDocument(storage, documentId, entry);
    },
    deleteLibraryGlossary(source) {
      return deleteLibrary(storage, source);
    },
    deleteDocumentGlossary(documentId, source) {
      return deleteDocument(storage, documentId, source);
    },
    hasAlwaysVendor(vendorId) {
      return (
        storage.query(
          "SELECT vendor_id FROM tx_always_vendors WHERE vendor_id = ?",
          [vendorId],
        ) !== undefined
      );
    },
    addAlwaysVendor(vendorId) {
      storage.execute(
        "INSERT OR IGNORE INTO tx_always_vendors (vendor_id) VALUES (?)",
        [vendorId],
      );
    },
  };
}

function readDocument(
  storage: AppStorage,
  documentId: string,
): StoredDocumentTerms | undefined {
  const row = storage.query(
    `SELECT status, job_id, pages_done, pages_total, spent_json, failure_kind,
            extractor_version, consent
     FROM tx_documents WHERE document_id = ?`,
    [documentId],
  );
  if (row === undefined) {
    return undefined;
  }
  const terms = storage
    .queryAll(
      `SELECT term_id, surface, variants_json, translation, keep_original,
              first_page, first_block_id, first_source_block_id, occurrences,
              definition_json, domain_json
       FROM tx_doc_terms WHERE document_id = ?`,
      [documentId],
    )
    .flatMap((termRow) => {
      const parsed = termFromRow(termRow);
      return parsed === undefined ? [] : [parsed];
    });
  const completedPages = storage
    .queryAll(
      "SELECT page FROM tx_completed_pages WHERE document_id = ? ORDER BY page",
      [documentId],
    )
    .flatMap((pageRow) =>
      typeof pageRow["page"] === "number" ? [pageRow["page"]] : [],
    );
  return documentFromRows(documentId, row, terms, completedPages);
}

function writeDocument(
  storage: AppStorage,
  clock: TermClock,
  record: StoredDocumentTerms,
): void {
  storage.transaction(() => {
    storage.execute(
      `INSERT INTO tx_documents (
         document_id, status, job_id, pages_done, pages_total, spent_json,
         failure_kind, extractor_version, consent, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(document_id) DO UPDATE SET
         status = excluded.status,
         job_id = excluded.job_id,
         pages_done = excluded.pages_done,
         pages_total = excluded.pages_total,
         spent_json = excluded.spent_json,
         failure_kind = excluded.failure_kind,
         extractor_version = excluded.extractor_version,
         consent = excluded.consent,
         updated_at = excluded.updated_at`,
      [
        record.documentId,
        record.status,
        record.jobId,
        record.pagesDone,
        record.pagesTotal,
        JSON.stringify(record.spent),
        record.failureKind,
        record.extractorVersion,
        record.consent,
        clock.nowIso(),
      ],
    );
    storage.execute("DELETE FROM tx_doc_terms WHERE document_id = ?", [
      record.documentId,
    ]);
    for (const term of record.terms) {
      storage.execute(
        `INSERT INTO tx_doc_terms (
           document_id, term_id, surface, variants_json, translation,
           keep_original, first_page, first_block_id, first_source_block_id,
           occurrences, definition_json, domain_json
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          record.documentId,
          term.termId,
          term.surface,
          JSON.stringify(term.variants),
          term.translation,
          term.keepOriginal ? 1 : 0,
          term.firstOccurrence.page,
          term.firstOccurrence.blockId,
          term.firstOccurrence.sourceBlockId,
          term.occurrences,
          term.definition === undefined
            ? null
            : JSON.stringify(term.definition),
          term.domain === null ? null : JSON.stringify(term.domain),
        ],
      );
    }
    storage.execute("DELETE FROM tx_completed_pages WHERE document_id = ?", [
      record.documentId,
    ]);
    for (const page of record.completedPages) {
      storage.execute(
        "INSERT INTO tx_completed_pages (document_id, page) VALUES (?, ?)",
        [record.documentId, page],
      );
    }
  });
}

function listGlossary(
  storage: AppStorage,
  sql: string,
  params?: readonly string[],
): GlossaryEntry[] {
  return storage.queryAll(sql, params).flatMap((row) => {
    const parsed = glossaryFromRow(row);
    return parsed === undefined ? [] : [parsed];
  });
}

function readLibrary(
  storage: AppStorage,
  source: string,
): GlossaryEntry | undefined {
  const row = storage.query(
    "SELECT source, target, note FROM tx_glossary_library WHERE source_key = ?",
    [normalizeTermKey(source)],
  );
  return row === undefined ? undefined : glossaryFromRow(row);
}

function readDocumentGlossary(
  storage: AppStorage,
  documentId: string,
  source: string,
): GlossaryEntry | undefined {
  const row = storage.query(
    "SELECT source, target, note FROM tx_glossary_document WHERE document_id = ? AND source_key = ?",
    [documentId, normalizeTermKey(source)],
  );
  return row === undefined ? undefined : glossaryFromRow(row);
}

function insertLibrary(storage: AppStorage, entry: GlossaryEntry): boolean {
  if (readLibrary(storage, entry.source) !== undefined) {
    return false;
  }
  storage.execute(
    `INSERT INTO tx_glossary_library (source_key, source, target, note)
     VALUES (?, ?, ?, ?)`,
    [
      normalizeTermKey(entry.source),
      entry.source,
      entry.target,
      entry.note ?? null,
    ],
  );
  return true;
}

function insertDocument(
  storage: AppStorage,
  documentId: string,
  entry: GlossaryEntry,
): boolean {
  if (readDocumentGlossary(storage, documentId, entry.source) !== undefined) {
    return false;
  }
  storage.execute(
    `INSERT INTO tx_glossary_document (document_id, source_key, source, target, note)
     VALUES (?, ?, ?, ?, ?)`,
    [
      documentId,
      normalizeTermKey(entry.source),
      entry.source,
      entry.target,
      entry.note ?? null,
    ],
  );
  return true;
}

function upsertLibrary(storage: AppStorage, entry: GlossaryEntry): void {
  storage.execute(
    `INSERT INTO tx_glossary_library (source_key, source, target, note)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(source_key) DO UPDATE SET
       source = excluded.source,
       target = excluded.target,
       note = excluded.note`,
    [
      normalizeTermKey(entry.source),
      entry.source,
      entry.target,
      entry.note ?? null,
    ],
  );
}

function upsertDocument(
  storage: AppStorage,
  documentId: string,
  entry: GlossaryEntry,
): void {
  storage.execute(
    `INSERT INTO tx_glossary_document (document_id, source_key, source, target, note)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(document_id, source_key) DO UPDATE SET
       source = excluded.source,
       target = excluded.target,
       note = excluded.note`,
    [
      documentId,
      normalizeTermKey(entry.source),
      entry.source,
      entry.target,
      entry.note ?? null,
    ],
  );
}

function updateLibrary(storage: AppStorage, entry: GlossaryEntry): boolean {
  const key = normalizeTermKey(entry.source);
  const existing = storage.query(
    "SELECT source_key FROM tx_glossary_library WHERE source_key = ?",
    [key],
  );
  if (existing === undefined) {
    return false;
  }
  upsertLibrary(storage, entry);
  return true;
}

function updateDocument(
  storage: AppStorage,
  documentId: string,
  entry: GlossaryEntry,
): boolean {
  const key = normalizeTermKey(entry.source);
  const existing = storage.query(
    "SELECT source_key FROM tx_glossary_document WHERE document_id = ? AND source_key = ?",
    [documentId, key],
  );
  if (existing === undefined) {
    return false;
  }
  upsertDocument(storage, documentId, entry);
  return true;
}

function deleteLibrary(storage: AppStorage, source: string): boolean {
  const key = normalizeTermKey(source);
  const existing = storage.query(
    "SELECT source_key FROM tx_glossary_library WHERE source_key = ?",
    [key],
  );
  if (existing === undefined) {
    return false;
  }
  storage.execute("DELETE FROM tx_glossary_library WHERE source_key = ?", [
    key,
  ]);
  return true;
}

function deleteDocument(
  storage: AppStorage,
  documentId: string,
  source: string,
): boolean {
  const key = normalizeTermKey(source);
  const existing = storage.query(
    "SELECT source_key FROM tx_glossary_document WHERE document_id = ? AND source_key = ?",
    [documentId, key],
  );
  if (existing === undefined) {
    return false;
  }
  storage.execute(
    "DELETE FROM tx_glossary_document WHERE document_id = ? AND source_key = ?",
    [documentId, key],
  );
  return true;
}
