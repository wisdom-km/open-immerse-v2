import { expect, it } from "vitest";

import {
  estimateExtractionQuote,
  quoteBlocksExtraction,
  wouldExceedCaps,
} from "../../src/pure.js";

it("keeps unknown cost unknown and does not treat it as zero", () => {
  const quote = estimateExtractionQuote({
    vendorId: "openai",
    model: "gpt-4.1",
    pagesRemaining: 2,
    textChars: 100,
    estCost: "unknown",
    perPaperCap: 1,
    monthRemaining: 1,
  });
  expect(quote.estCost).toBe("unknown");
  expect(quote.sends).toBe("text_layer_only");
  expect(quote.wouldExceed).toBeNull();
  expect(quoteBlocksExtraction(quote)).toBe(false);
});

it("blocks extraction when estimated cost exceeds the paper cap", () => {
  expect(
    wouldExceedCaps({
      estCost: 3,
      perPaperCap: 2,
      monthRemaining: 10,
    }),
  ).toBe("per_paper");
});
