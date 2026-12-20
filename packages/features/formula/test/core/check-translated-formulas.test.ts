import { parseAssetId } from "@oi/contracts";
import { describe, expect, it } from "vitest";

import {
  checkTranslatedFormulas,
  type ExpectedFormulaFragment,
} from "../../src/index.js";

function assetId(value: string) {
  const parsed = parseAssetId(value);
  if (!parsed.ok) {
    throw new Error("expected an asset id");
  }
  return parsed.value;
}

function fragment(
  overrides: Partial<ExpectedFormulaFragment> = {},
): ExpectedFormulaFragment {
  return {
    fragmentId: "f0",
    display: "inline",
    latex: "E=mc^2",
    placeholder: "⟦f0⟧",
    at: 0,
    cropAssetId: assetId("asset-1"),
    page: 3,
    ...overrides,
  };
}

describe("checkTranslatedFormulas", () => {
  it("AC-03 passes when restored inline math matches the fragment table", () => {
    const result = checkTranslatedFormulas({
      markdown: "能量 $E=mc^2$ 守恒",
      expected: [fragment()],
      stage: "restored",
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.failureKind).toBeNull();
      expect(result.value.keepSource).toBe(false);
      expect(result.value.crops).toEqual([]);
    }
  });

  it("passes when restored block math matches the fragment table", () => {
    const result = checkTranslatedFormulas({
      markdown: "$$\na+b\n$$",
      expected: [
        fragment({
          display: "block",
          latex: "\na+b\n",
        }),
      ],
      stage: "restored",
    });
    expect(result.ok).toBe(true);
  });

  it("AC-03 rejects translation when an inline dollar is missing", () => {
    const result = checkTranslatedFormulas({
      markdown: "能量 $E=mc^2 守恒",
      expected: [fragment()],
      stage: "restored",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.failureKind).toBe("check_failed");
      expect(result.error.codes).toEqual(["delimiter_unpaired"]);
      expect(result.error.keepSource).toBe(true);
    }
  });

  it("rejects translation when a block dollar pair is missing", () => {
    const result = checkTranslatedFormulas({
      markdown: "$$a+b",
      expected: [fragment({ display: "block", latex: "a+b" })],
      stage: "restored",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.codes).toEqual(["delimiter_unpaired"]);
    }
  });

  it("rejects translation when braces are unbalanced", () => {
    const result = checkTranslatedFormulas({
      markdown: "$\\frac{a}{b$",
      expected: [fragment({ latex: "\\frac{a}{b" })],
      stage: "restored",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.codes).toEqual(["brace_unbalanced"]);
      expect(result.error.failureKind).toBe("check_failed");
    }
  });

  it("AC-03 rejects translation when a formula is dropped", () => {
    const result = checkTranslatedFormulas({
      markdown: "只剩 $E=mc^2$",
      expected: [
        fragment(),
        fragment({
          fragmentId: "f1",
          latex: "a+b",
          placeholder: "⟦f1⟧",
          at: 8,
        }),
      ],
      stage: "restored",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.codes).toEqual(["formula_count"]);
    }
  });

  it("falls back to FormulaCropRef when the check fails and a crop exists", () => {
    const result = checkTranslatedFormulas({
      markdown: "$E=mc^2",
      expected: [fragment({ at: 4 })],
      stage: "restored",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.crops).toEqual([
        {
          fragmentId: "f0",
          at: 4,
          display: "inline",
          kind: "crop",
          assetId: assetId("asset-1"),
        },
      ]);
    }
  });

  it("falls back to a page link when the check fails and the crop is missing", () => {
    const result = checkTranslatedFormulas({
      markdown: "$E=mc^2",
      expected: [fragment({ cropAssetId: null, page: 7, at: 2 })],
      stage: "restored",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.crops).toEqual([
        {
          fragmentId: "f0",
          at: 2,
          display: "inline",
          kind: "page_link",
          page: 7,
        },
      ]);
    }
  });

  it("AC-72 passes when placeholders match count and order", () => {
    const result = checkTranslatedFormulas({
      markdown: "见 ⟦f0⟧ 与 ⟦f1⟧",
      expected: [
        fragment(),
        fragment({
          fragmentId: "f1",
          placeholder: "⟦f1⟧",
          latex: "a+b",
        }),
      ],
      stage: "placeholder",
    });
    expect(result.ok).toBe(true);
  });

  it("AC-72 rejects translation when a placeholder is missing", () => {
    const result = checkTranslatedFormulas({
      markdown: "见 ⟦f0⟧",
      expected: [
        fragment(),
        fragment({ fragmentId: "f1", placeholder: "⟦f1⟧" }),
      ],
      stage: "placeholder",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.codes).toEqual(["placeholder_count"]);
      expect(result.error.failureKind).toBe("check_failed");
    }
  });

  it("rejects restored markdown that still contains a placeholder", () => {
    const result = checkTranslatedFormulas({
      markdown: "见 ⟦f0⟧",
      expected: [fragment()],
      stage: "restored",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.codes).toEqual(["placeholder_unknown"]);
    }
  });

  it("rejects translation when restored latex differs from the fragment", () => {
    const result = checkTranslatedFormulas({
      markdown: "$E=mc^3$",
      expected: [fragment()],
      stage: "restored",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.codes).toEqual(["formula_mismatch"]);
    }
  });
});
