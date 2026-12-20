import { expect, it } from "vitest";

import * as seam from "../../src/index.js";
import * as view from "../../src/pure.js";

it("exports the formula check seam", () => {
  expect(Object.keys(seam).sort()).toEqual([
    "checkTranslatedFormulas",
    "decideFormulaDisplay",
  ]);
  expect(Object.keys(view).sort()).toEqual([
    "bracesBalanced",
    "checkFormulaSyntax",
    "checkPlaceholders",
    "checkTranslatedFormulas",
    "decideFormulaDisplay",
    "hasIllegalControlChar",
    "scanMathDelimiters",
  ]);
});
