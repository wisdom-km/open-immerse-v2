import { expect, it } from "vitest";

import * as seam from "../../src/index.js";
import * as view from "../../src/pure.js";

it("exports domain functions from the pure seam", () => {
  expect(Object.keys(view).sort()).toEqual([
    "FORMAT_VERSION",
    "FORMULA_SPAN_VERSION",
    "IDENTITY_MODEL_ID",
    "IDENTITY_PROVIDER_ID",
    "MAX_TRANSLATION_ATTEMPTS",
    "PLACEHOLDER_PROTOCOL_VERSION",
    "PROMPT_VERSION",
    "aggregateBlockProgress",
    "aggregatePageProgress",
    "buildTranslatePrompt",
    "cacheKeyParts",
    "checkTranslationIntegrity",
    "classifyTranslationFailure",
    "computeCacheKey",
    "computeFormulaDigest",
    "countFinishedBlocks",
    "decideRetranslate",
    "decideRetry",
    "defaultPromptVersion",
    "digestFragmentsFromProtected",
    "displayForVersions",
    "escapeModelText",
    "extractPlaceholders",
    "formulaMarkFromDecision",
    "formulaMarksFromDecisions",
    "glossaryDigest",
    "glossaryHitsForBlock",
    "insertFormulaCrops",
    "isIdentityBlock",
    "isIdentityPlaceholderText",
    "isTranslatableBlockKind",
    "pickAdoptedVersion",
    "projectBlockView",
    "restoreMarkdown",
    "segmentBlocks",
    "sha256Hex",
    "shouldReadCache",
    "shouldRenderShownMarkdown",
    "shouldWriteCache",
    "transitionBlockStatus",
    "writingFromDisplayDecision",
  ]);
});

it("re-exports the same domain functions from the use-case seam", () => {
  for (const name of Object.keys(view)) {
    expect(seam).toHaveProperty(name);
  }
  expect(seam).toHaveProperty("createTranslateBlock");
  expect(seam).toHaveProperty("createTranslatePage");
  expect(seam).toHaveProperty("createRetranslateBlock");
  expect(seam).toHaveProperty("createGetBlocks");
});
