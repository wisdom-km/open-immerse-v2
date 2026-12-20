import { expect, it } from "vitest";

import { isTranslatableBlockKind } from "../../src/index.js";

it("AC-58 treats paragraph, heading, caption, footnote, list_item, and quote as translation blocks", () => {
  for (const kind of [
    "paragraph",
    "heading",
    "caption",
    "footnote",
    "list_item",
    "quote",
  ] as const) {
    expect(isTranslatableBlockKind(kind)).toBe(true);
  }
});

it("AC-58 treats table, figure, and standalone formulas as not translation blocks", () => {
  for (const kind of [
    "table",
    "figure",
    "formula_inline",
    "formula_display",
    "other",
  ] as const) {
    expect(isTranslatableBlockKind(kind)).toBe(false);
  }
});
