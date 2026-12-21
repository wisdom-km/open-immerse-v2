import { expect, it } from "vitest";

import { glossaryDigest, glossaryHitsForBlock } from "../../src/index.js";

it("AC-74 keeps only terms that appear in the block", () => {
  const hits = glossaryHitsForBlock("The loss decreases.", [
    { source: "loss", target: "损失" },
    { source: "attention", target: "注意力" },
  ]);
  expect(hits).toEqual([{ source: "loss", target: "损失" }]);
});

it("AC-74 uses a fixed digest when nothing hits", () => {
  expect(glossaryDigest([])).toBe(glossaryDigest([]));
  expect(glossaryHitsForBlock("plain text", [])).toEqual([]);
});

it("sorts glossary hits by code point order, not locale order", () => {
  const hits = glossaryHitsForBlock("Z ä a", [
    { source: "ä", target: "变音" },
    { source: "a", target: "拉丁" },
    { source: "Z", target: "大写" },
  ]);
  expect(hits.map((entry) => entry.source)).toEqual(["Z", "a", "ä"]);
});

it("sorts equal sources by target code point order", () => {
  const hits = glossaryHitsForBlock("term", [
    { source: "term", target: "甲" },
    { source: "term", target: "乙" },
  ]);
  expect(hits.map((entry) => entry.target)).toEqual(["乙", "甲"]);
  expect(glossaryDigest(hits)).toBe(
    glossaryDigest(
      glossaryHitsForBlock("term", [
        { source: "term", target: "乙" },
        { source: "term", target: "甲" },
      ]),
    ),
  );
});
