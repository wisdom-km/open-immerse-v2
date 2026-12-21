import { expect, it } from "vitest";

import {
  formulaMarkFromDecision,
  formulaMarksFromDecisions,
} from "../../src/pure.js";

it("maps latex display decisions to the fixed formula marks", () => {
  expect(formulaMarkFromDecision("verified-latex")).toBe("verified");
  expect(formulaMarkFromDecision("source-checked-latex")).toBe(
    "source_checked",
  );
  expect(formulaMarkFromDecision("format-checked-latex")).toBe(
    "format_checked",
  );
});

it("omits crop and page placeholder decisions from formula marks", () => {
  expect(formulaMarkFromDecision("source-crop")).toBeNull();
  expect(formulaMarkFromDecision("page-placeholder")).toBeNull();
  expect(
    formulaMarksFromDecisions([
      { fragmentId: "f1", decision: "verified-latex" },
      { fragmentId: "f2", decision: "source-crop" },
      { fragmentId: "f3", decision: "source-checked-latex" },
      { fragmentId: "f4", decision: "page-placeholder" },
      { fragmentId: "f5", decision: "format-checked-latex" },
    ]),
  ).toEqual([
    { fragmentId: "f1", mark: "verified" },
    { fragmentId: "f3", mark: "source_checked" },
    { fragmentId: "f5", mark: "format_checked" },
  ]);
});
