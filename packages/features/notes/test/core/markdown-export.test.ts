import { expect, it } from "vitest";

import { exportNotesMarkdown } from "../../src/index.js";
import { DOCUMENT_ID, sampleNote } from "../support/note-fixture.js";

it("exports markdown with quote, page and block provenance", () => {
  const markdown = exportNotesMarkdown(DOCUMENT_ID, [sampleNote()]);
  expect(markdown).toContain("原文第 1 页");
  expect(markdown).toContain("块 b1");
  expect(markdown).toContain("> attention is all");
  expect(markdown).toContain("对照笔记 $x$");
});

it("AC-08 export keeps needs_reanchor notes and their original quote", () => {
  const markdown = exportNotesMarkdown(DOCUMENT_ID, [
    sampleNote({ anchorStatus: "needs_reanchor" }),
  ]);
  expect(markdown).toContain("待重新定位");
  expect(markdown).toContain("attention is all");
});
