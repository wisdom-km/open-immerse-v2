import { expect, it } from "vitest";

import * as seam from "../../src/index.js";
import * as view from "../../src/pure.js";

it("exports scan-detect, paragraph, and formula-span rules from both seams", () => {
  expect(Object.keys(seam).sort()).toEqual([
    "RULESET_VERSION",
    "detectScan",
    "extractFormulaSpans",
    "segmentParagraphs",
  ]);
  expect(Object.keys(view).sort()).toEqual([
    "RULESET_VERSION",
    "detectScan",
    "extractFormulaSpans",
    "segmentParagraphs",
  ]);
});
