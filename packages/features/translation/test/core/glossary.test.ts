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
