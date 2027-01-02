// @vitest-environment happy-dom
import { expect, it } from "vitest";

import { clampSelectionAnchor } from "../../src/ui/reader-selection.js";

it("clamps the selection toolbar inside the viewport", () => {
  expect(
    clampSelectionAnchor(
      { top: 400, left: 1300 },
      { width: 1192, height: 355 },
      { width: 220, height: 40 },
    ),
  ).toEqual({ top: 307, left: 964 });
  expect(
    clampSelectionAnchor(
      { top: -20, left: -10 },
      { width: 1192, height: 355 },
      { width: 220, height: 40 },
    ),
  ).toEqual({ top: 8, left: 8 });
});
