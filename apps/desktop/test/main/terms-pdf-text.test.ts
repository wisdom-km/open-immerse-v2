import { expect, it } from "vitest";

import { readFileSync } from "node:fs";
import path from "node:path";

import {
  factoryDirectoryUrl,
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
  expect(standardFontDataUrl().endsWith("/")).toBe(true);
  expect(standardFontDataUrl().endsWith("\\")).toBe(false);
});

it("ends a Windows factory directory with a slash and no trailing backslash", () => {
  const url = factoryDirectoryUrl(
    "C:\\app\\node_modules\\pdfjs-dist\\standard_fonts",
  );
  expect(url).toBe("C:/app/node_modules/pdfjs-dist/standard_fonts/");
  expect(url.endsWith("/")).toBe(true);
  expect(url.endsWith("\\")).toBe(false);
});
