import { expect, it } from "vitest";

import { createCreateNote, createGetNotesByIds } from "../../src/index.js";
import { createFakeNotesRepository } from "../../src/testing/fake-notes-repository.js";
import { DOCUMENT_ID, sampleAnchor } from "../support/note-fixture.js";

it("AC-27 getNotesByIds returns stable notes with ContentAnchor", () => {
  const repository = createFakeNotesRepository();
  const create = createCreateNote({
    repository,
    clock: { nowMs: () => Date.parse("2027-01-01T00:00:00.000Z") },
    ids: sequentialIds(),
  });
  create({
    documentId: DOCUMENT_ID as never,
    anchor: sampleAnchor(),
    quote: "attention is all",
    body: "one",
    tags: ["a"],
  });
  create({
    documentId: DOCUMENT_ID as never,
    anchor: sampleAnchor({ page: 2, blockId: "b2" as never }),
    quote: "second quote",
    body: "two",
    tags: [],
  });
  const result = createGetNotesByIds(repository)({
    ids: ["n2" as never, "missing" as never, "n1" as never],
  });
  expect(result.ok).toBe(true);
  if (!result.ok) {
    return;
  }
  expect(result.value.map((note) => note.id)).toEqual(["n2", "n1"]);
  expect(result.value[0]?.anchor.page).toBe(2);
  expect(result.value[1]?.anchor.blockId).toBe("b1");
  expect(result.value[1]?.quote).toBe("attention is all");
});

it("dedupes repeated NoteId values and keeps first-seen order", () => {
  const repository = createFakeNotesRepository();
  const create = createCreateNote({
    repository,
    clock: { nowMs: () => Date.parse("2027-01-01T00:00:00.000Z") },
    ids: sequentialIds(),
  });
  create({
    documentId: DOCUMENT_ID as never,
    anchor: sampleAnchor(),
    quote: "attention is all",
    body: "one",
    tags: ["a"],
  });
  create({
    documentId: DOCUMENT_ID as never,
    anchor: sampleAnchor({ page: 2, blockId: "b2" as never }),
    quote: "second quote",
    body: "two",
    tags: [],
  });
  const result = createGetNotesByIds(repository)({
    ids: ["n2" as never, "n1" as never, "n2" as never, "n1" as never],
  });
  expect(result.ok).toBe(true);
  if (!result.ok) {
    return;
  }
  expect(result.value.map((note) => note.id)).toEqual(["n2", "n1"]);
});

function sequentialIds(): { next: () => string } {
  const state = { n: 0 };
  return {
    next() {
      state.n += 1;
      return `n${String(state.n)}`;
    },
  };
}
