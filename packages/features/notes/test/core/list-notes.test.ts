import { expect, it } from "vitest";

import { createCreateNote, createListNotes } from "../../src/index.js";
import { createFakeNotesRepository } from "../../src/testing/fake-notes-repository.js";
import {
  DOCUMENT_ID,
  fakeMarkdown,
  sampleAnchor,
} from "../support/note-fixture.js";

it("AC-30 listNotes returns a parsed MdDocument for each body", () => {
  const repository = createFakeNotesRepository();
  createCreateNote({
    repository,
    clock: { nowMs: () => Date.parse("2027-01-01T00:00:00.000Z") },
    ids: { next: () => "n1" },
  })({
    documentId: DOCUMENT_ID as never,
    anchor: sampleAnchor(),
    quote: "attention is all",
    body: "对照 $x$",
    tags: [],
  });
  const listed = createListNotes({ repository, markdown: fakeMarkdown })({
    documentId: DOCUMENT_ID as never,
  });
  expect(listed.ok).toBe(true);
  if (!listed.ok) {
    return;
  }
  expect(listed.value[0]?.bodyDoc.blocks[0]?.t).toBe("paragraph");
  expect(listed.value[0]?.note.body).toBe("对照 $x$");
});
