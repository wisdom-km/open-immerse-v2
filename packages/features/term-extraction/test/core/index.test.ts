import { expect, it } from "vitest";

import * as seam from "../../src/index.js";
import * as view from "../../src/pure.js";

it("exports domain functions from the pure seam", () => {
  expect(Object.keys(view).sort()).toEqual([
    "EXTRACTOR_VERSION",
    "TERM_CAPABILITY",
    "TERM_PROMPT_VERSION",
    "applyGlossaryTranslations",
    "buildExtractionPrompt",
    "canStartExtraction",
    "classifyTermFailure",
    "decideTermsState",
    "dedupeTermCandidates",
    "estimateExtractionQuote",
    "isRetryableTermFailure",
    "markGlossaryHits",
    "mergeDocTerms",
    "normalizeSurface",
    "normalizeTermKey",
    "normalizeVariants",
    "parseExtractionOutput",
    "preserveUserDomain",
    "quoteBlocksExtraction",
    "resolveGlossaryConflict",
    "sortDocTerms",
    "sortLayeredGlossary",
    "termIdFromSurface",
    "termsStatusNames",
    "wouldExceedCaps",
  ]);
});

it("re-exports the same domain functions from the use-case seam", () => {
  for (const name of Object.keys(view)) {
    expect(seam).toHaveProperty(name);
  }
  expect(seam).toHaveProperty("createGetTerms");
  expect(seam).toHaveProperty("createAnswerExtractionConsent");
  expect(seam).toHaveProperty("createRetryExtraction");
  expect(seam).toHaveProperty("createListGlossary");
  expect(seam).toHaveProperty("createAddGlossaryEntry");
});
