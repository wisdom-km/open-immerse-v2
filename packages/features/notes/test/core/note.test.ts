import { expect, it } from "vitest";

import {
  createNoteRecord,
  noteInvariantsHold,
  updateNoteRecord,
} from "../../src/index.js";
import { sampleAnchor, sampleNote } from "../support/note-fixture.js";

it("note accepts a valid draft and keeps a stable id", () => {
  const note = createNoteRecord({
    id: "n1" as ReturnType<typeof sampleNote>["id"],
    draft: {
      documentId: sampleNote().documentId,
      anchor: sampleAnchor(),
      quote: "attention is all",
      body: "body",
      tags: ["a"],
    },
    now: "2027-01-01T00:00:00.000Z",
  });
  expect(note).toBeDefined();
  if (note === undefined) {
    return;
  }
  expect(noteInvariantsHold(note)).toBe(true);
  expect(note.anchorStatus).toBe("anchored");
});

it("note rejects an empty quote and a mismatched document", () => {
  expect(
    createNoteRecord({
      id: "n1" as ReturnType<typeof sampleNote>["id"],
      draft: {
        documentId: sampleNote().documentId,
        anchor: sampleAnchor(),
        quote: "",
        body: "body",
        tags: [],
      },
      now: "2027-01-01T00:00:00.000Z",
    }),
  ).toBeUndefined();
  expect(
    createNoteRecord({
      id: "n1" as ReturnType<typeof sampleNote>["id"],
      draft: {
        documentId: "cd".repeat(32),
        anchor: sampleAnchor(),
        quote: "attention is all",
        body: "body",
        tags: [],
      },
      now: "2027-01-01T00:00:00.000Z",
    }),
  ).toBeUndefined();
});

it("note updates body and tags without changing the quote", () => {
  const next = updateNoteRecord(
    sampleNote(),
    { body: "新正文", tags: ["b"] },
    "2027-01-02T00:00:00.000Z",
  );
  expect(next?.body).toBe("新正文");
  expect(next?.tags).toEqual(["b"]);
  expect(next?.quote).toBe("attention is all");
});
