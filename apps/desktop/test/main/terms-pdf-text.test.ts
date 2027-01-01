import { expect, it } from "vitest";

import { joinPdfTextItems } from "../../src/main/terms-pdf-text.js";

it("keeps line breaks and word spaces when joining PDF text items", () => {
  expect(
    joinPdfTextItems([
      { str: "Attention", hasEOL: true },
      { str: "translation", hasEOL: false },
    ]),
  ).toBe("Attention\ntranslation");
  expect(
    joinPdfTextItems([
      { str: "Attention", hasEOL: false },
      { str: "translation", hasEOL: false },
    ]),
  ).toBe("Attention translation");
});
