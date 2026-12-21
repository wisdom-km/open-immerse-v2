import { expect, it } from "vitest";

import {
  applyGlossaryTranslations,
  resolveGlossaryConflict,
  sortDocTerms,
  sortLayeredGlossary,
} from "../../src/pure.js";
import type { DocTerm } from "@oi/contracts";

it("lets the library glossary override a document entry", () => {
  const resolved = resolveGlossaryConflict(
    [{ source: "attention", target: "注意" }],
    [{ source: "Attention", target: "注意力" }],
  );
  expect(resolved).toEqual([{ source: "Attention", target: "注意力" }]);
});

it("sorts library entries before document entries", () => {
  const sorted = sortLayeredGlossary([
    { source: "b", target: "乙", scope: "document" },
    { source: "a", target: "甲", scope: "library" },
  ]);
  expect(sorted.map((entry) => entry.scope)).toEqual(["library", "document"]);
});

it("applies glossary translations onto matching document terms", () => {
  const terms = applyGlossaryTranslations(
    [sampleTerm()],
    [{ source: "attention", target: "注意力机制" }],
  );
  expect(terms[0]?.translation).toBe("注意力机制");
  expect(terms[0]?.inGlossary).toBe(true);
});

it("sorts terms by first occurrence then surface", () => {
  const sorted = sortDocTerms(
    [
      { ...sampleTerm(), surface: "zeta", firstOccurrence: occ(2) },
      { ...sampleTerm(), surface: "alpha", firstOccurrence: occ(1) },
    ],
    "first",
  );
  expect(sorted.map((term) => term.surface)).toEqual(["alpha", "zeta"]);
});

function occ(page: number): DocTerm["firstOccurrence"] {
  return { page, blockId: "b1", sourceBlockId: "sb1" };
}

function sampleTerm(): DocTerm {
  return {
    termId: "t_1",
    surface: "attention",
    variants: [],
    translation: "注意",
    keepOriginal: false,
    firstOccurrence: occ(1),
    occurrences: 1,
    inGlossary: false,
    domain: null,
  };
}
