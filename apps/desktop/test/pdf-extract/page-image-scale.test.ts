import { expect, it } from "vitest";

import { pageImageScale } from "../../src/renderer/pdf-extract/page-image-scale.js";

it("scales by dpi over 72 when the long edge stays within the cap", () => {
  const sized = pageImageScale({
    pageWidthPt: 72,
    pageHeightPt: 144,
    dpi: 144,
    maxEdgePx: 1000,
  });
  expect(sized).toEqual({
    scale: 2,
    pixelWidth: 144,
    pixelHeight: 288,
  });
});

it("caps the long edge when dpi would exceed maxEdgePx", () => {
  const sized = pageImageScale({
    pageWidthPt: 1000,
    pageHeightPt: 500,
    dpi: 144,
    maxEdgePx: 500,
  });
  expect(sized?.pixelWidth).toBe(500);
  expect(sized?.pixelHeight).toBe(250);
  expect(sized?.scale).toBe(0.5);
});

it("returns undefined when dpi or page size is not positive", () => {
  expect(
    pageImageScale({
      pageWidthPt: 100,
      pageHeightPt: 100,
      dpi: 0,
      maxEdgePx: 100,
    }),
  ).toBeUndefined();
});
