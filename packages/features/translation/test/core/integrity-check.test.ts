import { expect, it } from "vitest";

import {
  checkTranslationIntegrity,
  extractPlaceholders,
} from "../../src/pure.js";

const extracted = extractPlaceholders({
  sourceText: "Value $x$ is 3 in [1].",
});

it("AC-03 accepts a translation that keeps placeholders, numbers, and citations", () => {
  const result = checkTranslationIntegrity(
    extracted.placeholderText,
    "数值 ⟦f1⟧ 为 3，见 [1]。",
    extracted.fragments,
  );
  expect(result).toEqual({ ok: true, codes: [] });
});

it("AC-72 rejects unknown placeholders", () => {
  const result = checkTranslationIntegrity(
    extracted.placeholderText,
    "数值 ⟦f1⟧ 与 ⟦f9⟧ 为 3，见 [1]。",
    extracted.fragments,
  );
  expect(result.ok).toBe(false);
  expect(result.codes).toContain("placeholder_unknown");
});

it("AC-72 rejects modified placeholders and does not repair them", () => {
  const samples = ["⟦ f1 ⟧", "[f1]", "⟦f１⟧", "[[f1]]"];
  for (const token of samples) {
    const result = checkTranslationIntegrity(
      extracted.placeholderText,
      `数值 ${token} 为 3，见 [1]。`,
      extracted.fragments,
    );
    expect(result.ok).toBe(false);
    expect(result.codes).toContain("placeholder_modified");
  }
});

it("rejects missing, duplicate, and empty translations", () => {
  expect(
    checkTranslationIntegrity(
      extracted.placeholderText,
      "数值为 3，见 [1]。",
      extracted.fragments,
    ).codes,
  ).toContain("placeholder_missing");
  expect(
    checkTranslationIntegrity(
      extracted.placeholderText,
      "数值 ⟦f1⟧ 与 ⟦f1⟧ 为 3，见 [1]。",
      extracted.fragments,
    ).codes,
  ).toContain("placeholder_duplicate");
  expect(
    checkTranslationIntegrity(
      extracted.placeholderText,
      "   ",
      extracted.fragments,
    ).codes,
  ).toContain("empty_translation");
});
