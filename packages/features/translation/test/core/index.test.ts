import { expect, it } from "vitest";

import * as seam from "../../src/index.js";
import * as view from "../../src/pure.js";

it("exports the same domain functions from both seams", () => {
  expect(Object.keys(seam).sort()).toEqual(Object.keys(view).sort());
  expect(Object.keys(seam).sort()).toEqual([
    "FORMAT_VERSION",
    "FORMULA_SPAN_VERSION",
    "MAX_TRANSLATION_ATTEMPTS",
    "PLACEHOLDER_PROTOCOL_VERSION",
    "PROMPT_VERSION",
    "aggregateBlockProgress",
    "aggregatePageProgress",
    "buildTranslatePrompt",
    "cacheKeyParts",
    "classifyTranslationFailure",
    "computeCacheKey",
    "computeFormulaDigest",
    "countFinishedBlocks",
    "decideRetranslate",
    "decideRetry",
    "defaultPromptVersion",
    "glossaryDigest",
    "glossaryHitsForBlock",
    "isTranslatableBlockKind",
    "segmentBlocks",
    "sha256Hex",
    "shouldReadCache",
    "shouldWriteCache",
    "writingFromDisplayDecision",
  ]);
});
