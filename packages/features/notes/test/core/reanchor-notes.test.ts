import { expect, it } from "vitest";

import {
  createCreateNote,
  createListNotes,
  createReanchorNotes,
} from "../../src/index.js";
import { createFakeNotesRepository } from "../../src/testing/fake-notes-repository.js";
import {
  DOCUMENT_ID,
  fakeMarkdown,
  sampleAnchor,
  sampleBlock,
} from "../support/note-fixture.js";

it("AC-08 reanchor never drops notes and relocates a unique hit", () => {
  const repository = createFakeNotesRepository();
  const created = createCreateNote({
    repository,
    clock: { nowMs: () => Date.parse("2027-01-01T00:00:00.000Z") },
    ids: { next: () => "n1" },
  })({
    documentId: DOCUMENT_ID as never,
    anchor: sampleAnchor(),
    quote: "attention is all",
    body: "body",
    tags: [],
  });
  expect(created.ok).toBe(true);
  const result = createReanchorNotes({
    repository,
    clock: { nowMs: () => Date.parse("2027-01-02T00:00:00.000Z") },
    pages: {
      listBlocks() {
        return {
          ok: true,
          value: [sampleBlock({ blockId: "b1", revisionId: "rev-9" })],
        };
      },
    },
  })({ documentId: DOCUMENT_ID as never });
  expect(result.ok).toBe(true);
  if (!result.ok) {
    return;
  }
  expect(result.value).toHaveLength(1);
  expect(result.value[0]?.anchorStatus).toBe("anchored");
  expect(result.value[0]?.anchor.revisionId).toBe("rev-9");
  expect(result.value[0]?.quote).toBe("attention is all");
});

it("AC-08 keeps a translation note anchored when the unchanged page is re-adopted", () => {
  const repository = createFakeNotesRepository();
  const created = createCreateNote({
    repository,
    clock: { nowMs: () => Date.parse("2027-01-01T00:00:00.000Z") },
    ids: { next: () => "n1" },
  })({
    documentId: DOCUMENT_ID as never,
    anchor: sampleAnchor({
      quote: { exact: "注意力就是你所需要的一切" },
    }),
    quote: "注意力就是你所需要的一切",
    body: "body",
    tags: [],
  });
  expect(created.ok).toBe(true);
  const result = createReanchorNotes({
    repository,
    clock: { nowMs: () => Date.parse("2027-01-02T00:00:00.000Z") },
    pages: {
      listBlocks() {
        return {
          ok: true,
          value: [
            sampleBlock({
              blockId: "b1",
              revisionId: "rev-9",
              text: "the attention is all you need",
            }),
          ],
        };
      },
    },
  })({ documentId: DOCUMENT_ID as never });
  expect(result.ok).toBe(true);
  if (!result.ok) {
    return;
  }
  expect(result.value).toHaveLength(1);
  expect(result.value[0]?.anchorStatus).toBe("anchored");
  expect(result.value[0]?.anchor.blockId).toBe("b1");
  expect(result.value[0]?.quote).toBe("注意力就是你所需要的一切");
});

it("AC-08 relocates a source quote after the original block id changes", () => {
  const repository = createFakeNotesRepository();
  createCreateNote({
    repository,
    clock: { nowMs: () => Date.parse("2027-01-01T00:00:00.000Z") },
    ids: { next: () => "n1" },
  })({
    documentId: DOCUMENT_ID as never,
    anchor: sampleAnchor(),
    quote: "attention is all",
    body: "body",
    tags: [],
  });
  const result = createReanchorNotes({
    repository,
    clock: { nowMs: () => Date.parse("2027-01-02T00:00:00.000Z") },
    pages: {
      listBlocks() {
        return {
          ok: true,
          value: [
            sampleBlock({
              blockId: "b9",
              text: "the attention is all you need",
            }),
          ],
        };
      },
    },
  })({ documentId: DOCUMENT_ID as never });
  expect(result.ok).toBe(true);
  if (!result.ok) {
    return;
  }
  expect(result.value[0]?.anchorStatus).toBe("anchored");
  expect(result.value[0]?.anchor.blockId).toBe("b9");
  expect(result.value[0]?.quote).toBe("attention is all");
});

it("AC-08 marks needs_reanchor when the block and quote are both gone", () => {
  const repository = createFakeNotesRepository();
  createCreateNote({
    repository,
    clock: { nowMs: () => Date.parse("2027-01-01T00:00:00.000Z") },
    ids: { next: () => "n1" },
  })({
    documentId: DOCUMENT_ID as never,
    anchor: sampleAnchor(),
    quote: "attention is all",
    body: "body",
    tags: [],
  });
  const result = createReanchorNotes({
    repository,
    clock: { nowMs: () => Date.parse("2027-01-02T00:00:00.000Z") },
    pages: {
      listBlocks() {
        return {
          ok: true,
          value: [
            sampleBlock({ blockId: "other", text: "unrelated paragraph" }),
          ],
        };
      },
    },
  })({ documentId: DOCUMENT_ID as never });
  expect(result.ok).toBe(true);
  if (!result.ok) {
    return;
  }
  expect(result.value[0]?.anchorStatus).toBe("needs_reanchor");
  expect(result.value[0]?.quote).toBe("attention is all");
});

it("AC-08 ambiguous reparse marks every unresolved note needs_reanchor", () => {
  const repository = createFakeNotesRepository();
  createCreateNote({
    repository,
    clock: { nowMs: () => Date.parse("2027-01-01T00:00:00.000Z") },
    ids: { next: () => "n1" },
  })({
    documentId: DOCUMENT_ID as never,
    anchor: sampleAnchor({ blockId: null }),
    quote: "attention is all",
    body: "body",
    tags: [],
  });
  const result = createReanchorNotes({
    repository,
    clock: { nowMs: () => Date.parse("2027-01-02T00:00:00.000Z") },
    pages: {
      listBlocks() {
        return {
          ok: true,
          value: [
            sampleBlock({ blockId: "x1", text: "attention is all here" }),
            sampleBlock({
              blockId: "x2",
              page: 1,
              text: "attention is all there",
            }),
          ],
        };
      },
    },
  })({ documentId: DOCUMENT_ID as never });
  expect(result.ok).toBe(true);
  if (!result.ok) {
    return;
  }
  expect(result.value).toHaveLength(1);
  expect(result.value[0]?.anchorStatus).toBe("needs_reanchor");
  expect(result.value[0]?.quote).toBe("attention is all");
  const listed = createListNotes({ repository, markdown: fakeMarkdown })({
    documentId: DOCUMENT_ID as never,
  });
  expect(listed.ok && listed.value).toHaveLength(1);
});
