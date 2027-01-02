import { expect, it } from "vitest";

import {
  createGetBibliographicRecords,
  libraryFailure,
} from "../../src/index.js";
import {
  createFakeLibraryRepository,
  seedBibliographic,
  seedLibrary,
} from "../../src/testing/fake-library-repository.js";
import { pathLeaks } from "../support/path-leaks.js";

const ID_A = "a".repeat(64);
const ID_B = "b".repeat(64);
const ID_C = "c".repeat(64);
const MISSING = "d".repeat(64);

function seeded() {
  const repository = createFakeLibraryRepository();
  seedLibrary(repository, row(ID_A, "Alpha"));
  seedLibrary(repository, row(ID_B, "Beta"));
  seedLibrary(repository, row(ID_C, "Gamma"));
  seedBibliographic(repository, ID_A, {
    authors: ["Ada", "Alan"],
    year: 2017,
    doi: "10.1000/alpha",
    arxivId: "1706.03762",
    arxivVersion: "v5",
  });
  return repository;
}

function row(id: string, title: string) {
  return {
    id,
    fileName: `${title}.pdf`,
    title,
    originalPath: `/secret/${title}.pdf`,
    addedAt: "2026-01-01T00:00:00.000Z",
    openedAt: null,
    progressPage: null,
  };
}

it("AC-27 returns bibliographic fields for a batch of document ids", () => {
  const result = createGetBibliographicRecords(seeded())({
    documentIds: [ID_A, ID_B],
  });
  expect(result.ok && result.value).toEqual([
    {
      documentId: ID_A,
      title: "Alpha",
      authors: ["Ada", "Alan"],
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
  expect(pathLeaks(result, ["/secret"])).toEqual([]);
});

it("AC-27 keeps first-seen order and drops duplicate document ids", () => {
  const result = createGetBibliographicRecords(seeded())({
    documentIds: [ID_C, ID_A, ID_C, ID_B, ID_A],
  });
  expect(result.ok && result.value.map((item) => item.documentId)).toEqual([
    ID_C,
    ID_A,
    ID_B,
  ]);
});

it("AC-27 falls back missing bibliographic fields to empty authors and nulls", () => {
  const repository = createFakeLibraryRepository();
  seedLibrary(repository, row(ID_A, "Alpha"));
  seedBibliographic(repository, ID_A, {
    authors: "not-json",
    year: "2017",
    doi: "",
    arxivId: 12,
    arxivVersion: null,
  });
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

it("AC-27 skips missing and unparsable document ids without failing the batch", () => {
  const result = createGetBibliographicRecords(seeded())({
    documentIds: [MISSING, "not-an-id", ID_B, ID_A.toUpperCase()],
  });
  expect(result.ok && result.value.map((item) => item.documentId)).toEqual([
    ID_B,
  ]);
});

it("AC-27 returns an empty list when every requested id is absent", () => {
  const result = createGetBibliographicRecords(seeded())({
    documentIds: [MISSING],
  });
  expect(result).toEqual({ ok: true, value: [] });
});

it("AC-27 returns an empty list when documentIds is empty", () => {
  const result = createGetBibliographicRecords(seeded())({ documentIds: [] });
  expect(result).toEqual({ ok: true, value: [] });
});

it("forwards rejected when the bibliographic read fails", () => {
  const result = createGetBibliographicRecords({
    findBibliographicByIds: () => ({
      ok: false,
      error: libraryFailure("rejected"),
    }),
  })({ documentIds: [ID_A] });
  expect(result).toEqual({ ok: false, error: libraryFailure("rejected") });
});
