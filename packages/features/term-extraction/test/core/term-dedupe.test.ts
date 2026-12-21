import { expect, it } from "vitest";

import { dedupeTermCandidates, mergeDocTerms } from "../../src/pure.js";
import type { TermCandidate } from "../../src/pure.js";

it("merges candidates that share a normalized key", () => {
  const merged = dedupeTermCandidates([
    candidate("Attention", 2, "b2"),
    candidate("attention", 1, "b1"),
  ]);
  expect(merged).toHaveLength(1);
  expect(merged[0]?.occurrences).toBe(2);
  expect(merged[0]?.firstOccurrence.page).toBe(1);
});

it("keeps a user domain when later extraction merges the same term", () => {
  const first = dedupeTermCandidates([
    {
      ...candidate("attention", 1, "b1"),
      domain: { id: "ml", name: "ML", source: "user" },
    },
  ]);
  const incoming = dedupeTermCandidates([
    {
      ...candidate("Attention", 2, "b2"),
      domain: { id: "nlp", name: "NLP", source: "llm" },
    },
  ]);
  const merged = mergeDocTerms(first, incoming);
  expect(merged[0]?.domain).toEqual({ id: "ml", name: "ML", source: "user" });
});

function candidate(
  surface: string,
  page: number,
  blockId: string,
): TermCandidate {
  return {
    surface,
    variants: [],
    translation: "注意力",
    keepOriginal: false,
    page,
    blockId,
    sourceBlockId: blockId,
    definitionText: null,
    domain: null,
  };
}
