import { expect, it } from "vitest";

import {
  extractPlaceholders,
  isIdentityPlaceholderText,
  restoreMarkdown,
} from "../../src/pure.js";

it("extracts inline and block formulas into stable tokens", () => {
  const extracted = extractPlaceholders({
    sourceText: "Loss $$E=mc^2$$ drops by $x_i$.",
  });
  expect(extracted.placeholderText).toBe("Loss ⟦f1⟧ drops by ⟦f2⟧.");
  expect(extracted.fragments.map((item) => item.token)).toEqual([
    "⟦f1⟧",
    "⟦f2⟧",
  ]);
  expect(extracted.fragments[0]).toMatchObject({
    kind: "formula",
    display: "block",
    latex: "E=mc^2",
  });
});

it("protects inline code, fences, and literal brackets", () => {
  const extracted = extractPlaceholders({
    sourceText: "Use `alpha` and ⟦note⟧.\n```\ncode\n```",
  });
  expect(extracted.placeholderText).toContain("⟦c1⟧");
  expect(extracted.placeholderText).toContain("⟦l1⟧");
  expect(extracted.placeholderText).toContain("⟦l2⟧");
  expect(extracted.placeholderText).toContain("⟦c2⟧");
  const restored = restoreMarkdown(
    extracted.placeholderText,
    extracted.fragments,
  );
  expect(restored.markdown).toContain("`alpha`");
  expect(restored.markdown).toContain("⟦note⟧");
});

it("AC-72 restores literal brackets byte-for-byte", () => {
  const source = "See ⟦raw⟧ and ⟧tail⟦.";
  const extracted = extractPlaceholders({ sourceText: source });
  const restored = restoreMarkdown(
    extracted.placeholderText,
    extracted.fragments,
  );
  expect(restored.markdown).toBe(source);
});

it("treats a formula-only block as identity", () => {
  const extracted = extractPlaceholders({ sourceText: "$$a+b$$" });
  expect(isIdentityPlaceholderText(extracted.placeholderText)).toBe(true);
});
