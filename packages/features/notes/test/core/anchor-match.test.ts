import { expect, it } from "vitest";

import { applyReanchor, decideReanchor } from "../../src/index.js";
import {
  sampleAnchor,
  sampleBlock,
  sampleNote,
} from "../support/note-fixture.js";

it("AC-08 relocates when the block id still uniquely matches", () => {
  const decision = decideReanchor(sampleNote(), [
    sampleBlock({ blockId: "b1", revisionId: "rev-2" }),
  ]);
  expect(decision.kind).toBe("relocated");
  if (decision.kind !== "relocated") {
    return;
  }
  expect(decision.anchor.revisionId).toBe("rev-2");
  expect(decision.anchor.blockId).toBe("b1");
});

it("AC-08 relocates by unique quote context when the block id is gone", () => {
  const decision = decideReanchor(sampleNote(), [
    sampleBlock({
      blockId: "b9",
      text: "the attention is all you need",
    }),
  ]);
  expect(decision.kind).toBe("relocated");
  if (decision.kind !== "relocated") {
    return;
  }
  expect(decision.anchor.blockId).toBe("b9");
});

it("AC-08 marks needs_reanchor when two blocks share the same quote", () => {
  const note = sampleNote({
    anchor: sampleAnchor({ blockId: null }),
  });
  const decision = decideReanchor(note, [
    sampleBlock({ blockId: "b2", text: "the attention is all you need" }),
    sampleBlock({
      blockId: "b3",
      page: 1,
      text: "the attention is all you need",
    }),
  ]);
  expect(decision.kind).toBe("needs_reanchor");
});

it("AC-08 keeps a translation quote anchored when the original block id is unchanged", () => {
  const note = sampleNote({
    quote: "注意力就是你所需要的一切",
    anchor: sampleAnchor({
      quote: { exact: "注意力就是你所需要的一切" },
    }),
  });
  const applied = applyReanchor(note, [
    sampleBlock({
      blockId: "b1",
      revisionId: "rev-9",
      text: "the attention is all you need",
    }),
  ]);
  expect(applied.anchorStatus).toBe("anchored");
  expect(applied.quote).toBe(note.quote);
  expect(applied.anchor.blockId).toBe("b1");
  expect(applied.anchor.revisionId).toBe("rev-9");
});

it("AC-08 keeps a translation quote anchored when it matches the new block translation", () => {
  const note = sampleNote({
    quote: "注意力就是你所需要的一切",
    anchor: sampleAnchor({
      quote: { exact: "注意力就是你所需要的一切" },
    }),
  });
  const decision = decideReanchor(note, [
    sampleBlock({
      blockId: "b1",
      text: "rewritten source without the quote",
      translationText: "注意力就是你所需要的一切",
    }),
  ]);
  expect(decision.kind).toBe("relocated");
});

it("AC-08 does not treat a reused block id as relocated when the quote is gone", () => {
  const note = sampleNote();
  const applied = applyReanchor(note, [
    sampleBlock({
      blockId: "b1",
      text: "rewritten paragraph without the quote",
      translationText: "改写后的译文也不含原引文",
    }),
  ]);
  expect(applied.anchorStatus).toBe("needs_reanchor");
  expect(applied.quote).toBe(note.quote);
});

it("AC-08 relocates a source quote to a new block id when the text still matches", () => {
  const decision = decideReanchor(sampleNote(), [
    sampleBlock({
      blockId: "b9",
      text: "the attention is all you need",
    }),
  ]);
  expect(decision.kind).toBe("relocated");
  if (decision.kind !== "relocated") {
    return;
  }
  expect(decision.anchor.blockId).toBe("b9");
});

it("does not relocate a whitespace-only quote or a word-internal substring", () => {
  const spaced = sampleNote({
    quote: "   ",
    anchor: sampleAnchor({
      blockId: null,
      quote: { exact: "   " },
    }),
  });
  expect(
    decideReanchor(spaced, [
      sampleBlock({ text: "the attention is all you need" }),
    ]).kind,
  ).toBe("needs_reanchor");
  const cat = sampleNote({
    quote: "cat",
    anchor: sampleAnchor({
      blockId: null,
      quote: { exact: "cat" },
    }),
  });
  expect(
    decideReanchor(cat, [sampleBlock({ blockId: "b9", text: "concatenate" })])
      .kind,
  ).toBe("needs_reanchor");
});

it("AC-08 marks needs_reanchor and keeps the original quote when nothing matches", () => {
  const note = sampleNote();
  const applied = applyReanchor(note, [
    sampleBlock({ blockId: "other", text: "unrelated paragraph" }),
  ]);
  expect(applied.anchorStatus).toBe("needs_reanchor");
  expect(applied.quote).toBe(note.quote);
  expect(applied.anchor).toEqual(note.anchor);
});
