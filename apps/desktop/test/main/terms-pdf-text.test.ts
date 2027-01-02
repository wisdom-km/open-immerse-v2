import { expect, it } from "vitest";

import { readFileSync } from "node:fs";
import path from "node:path";

import {
  joinPdfTextItems,
  standardFontDataUrl,
} from "../../src/main/terms-pdf-text.js";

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

it("reads a pdfjs standard font from the directory passed to getDocument", () => {
  const font = path.join(standardFontDataUrl(), "LiberationSans-Regular.ttf");
  expect(readFileSync(font).byteLength).toBeGreaterThan(0);
});
