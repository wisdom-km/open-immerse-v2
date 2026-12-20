import { expect, it } from "vitest";

import * as seam from "../../src/index.js";
import * as view from "../../src/pure.js";

it("exports block-id and bbox-align from the display seam", () => {
  expect(Object.keys(view).sort()).toEqual([
    "MATCH_THRESHOLD",
    "assignStableBlockIds",
    "bboxAlign",
    "bboxAlignDetailed",
    "fnv1a36",
    "normalizeMatchText",
    "normalizeSeedText",
    "quantizeBBox",
    "stableBlockId",
  ]);
});

it("exports adopt use cases from the use-case seam", () => {
  expect(Object.keys(seam).sort()).toEqual([
    "assignStableBlockIds",
    "bboxAlign",
    "bboxAlignDetailed",
    "createAdoptPage",
    "createGetAdoptedPage",
    "createListAdoptedPages",
    "documentFailure",
    "stableBlockId",
  ]);
});
