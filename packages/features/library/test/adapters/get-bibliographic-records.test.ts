import { expect, it } from "vitest";

import { createSqliteLibraryRepository } from "../../src/adapters/sqlite-library-repository.js";
import {
  createGetBibliographicRecords,
  parseLibraryEntryId,
} from "../../src/index.js";
import { pathLeaks } from "../support/path-leaks.js";
import { withLibrary } from "../support/library-fixture.js";

const ID_A = "a".repeat(64);
const ID_B = "b".repeat(64);
const ID_C = "c".repeat(64);
const MISSING = "d".repeat(64);

it("AC-27 reads a sqlite batch in request order and skips missing ids", () => {
  withLibrary((fixture) => {
    const repository = createSqliteLibraryRepository(fixture.storage);
    insertEntry(repository, ID_A, "Alpha");
    insertEntry(repository, ID_B, "Beta");
    insertEntry(repository, ID_C, "Gamma");
    fixture.storage.execute(
      "INSERT INTO lib_bibliographic (document_id, authors, year, doi, arxiv_id, arxiv_version) VALUES (?, ?, ?, ?, ?, ?)",
      [ID_A, '["Ada"]', 2017, "10.1000/alpha", "1706.03762", "v5"],
    );
    const result = createGetBibliographicRecords(repository)({
      documentIds: [ID_C, MISSING, ID_A, ID_C, ID_B],
    });
    expect(result.ok && result.value).toEqual([
      {
        documentId: ID_C,
        title: "Gamma",
        authors: [],
        year: null,
        doi: null,
        arxivId: null,
        arxivVersion: null,
      },
      {
        documentId: ID_A,
        title: "Alpha",
        authors: ["Ada"],
        year: 2017,
        doi: "10.1000/alpha",
        arxivId: "1706.03762",
        arxivVersion: "v5",
      },
      {
        documentId: ID_B,
        title: "Beta",
        authors: [],
        year: null,
        doi: null,
        arxivId: null,
        arxivVersion: null,
      },
    ]);
    expect(pathLeaks(result, [])).toEqual([]);
  });
});

it("AC-27 falls back sqlite rows whose bibliographic columns are unusable", () => {
  withLibrary((fixture) => {
    const repository = createSqliteLibraryRepository(fixture.storage);
    insertEntry(repository, ID_A, "Alpha");
    fixture.storage.execute(
      "INSERT INTO lib_bibliographic (document_id, authors, year, doi, arxiv_id, arxiv_version) VALUES (?, ?, ?, ?, ?, ?)",
      [ID_A, "{bad", null, "", null, ""],
    );
    const result = createGetBibliographicRecords(repository)({
      documentIds: [ID_A],
    });
    expect(result.ok && result.value).toEqual([
      {
        documentId: ID_A,
        title: "Alpha",
        authors: [],
        year: null,
        doi: null,
        arxivId: null,
        arxivVersion: null,
      },
    ]);
  });
});

it("AC-27 returns an empty sqlite list when the requested id is absent", () => {
  withLibrary((fixture) => {
    const repository = createSqliteLibraryRepository(fixture.storage);
    insertEntry(repository, ID_A, "Alpha");
    const result = createGetBibliographicRecords(repository)({
      documentIds: [MISSING, "not-an-id"],
    });
    expect(result).toEqual({ ok: true, value: [] });
  });
});

function insertEntry(
  repository: ReturnType<typeof createSqliteLibraryRepository>,
  id: string,
  title: string,
): void {
  const parsed = parseLibraryEntryId(id);
  if (parsed === undefined) {
    throw new Error("id");
  }
  const inserted = repository.insert({
    id: parsed,
    fileName: `${title}.pdf`,
    title,
    originalPath: `/library-source/${title}.pdf`,
    addedAt: "2026-01-01T00:00:00.000Z",
    openedAt: null,
    progressPage: null,
  });
  if (!inserted.ok) {
    throw new Error(inserted.error.code);
  }
}
