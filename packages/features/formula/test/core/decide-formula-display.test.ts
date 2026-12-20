import { parseAssetId } from "@oi/contracts";
import { describe, expect, it } from "vitest";

import { decideFormulaDisplay } from "../../src/index.js";

function assetId(value: string) {
  const parsed = parseAssetId(value);
  if (!parsed.ok) {
    throw new Error("expected an asset id");
  }
  return parsed.value;
}

describe("decideFormulaDisplay", () => {
  it("AC-89 returns format-checked-latex when syntax checks pass", () => {
    const result = decideFormulaDisplay({
      fragmentId: "f0",
      display: "inline",
      latex: "E=mc^2",
      at: 0,
      cropAssetId: assetId("asset-1"),
      page: 1,
    });
    expect(result).toEqual({
      decision: "format-checked-latex",
      latex: "E=mc^2",
      crop: null,
      mark: "format_checked",
    });
  });

  it("does not mark a passing formula as verified-latex", () => {
    const result = decideFormulaDisplay({
      fragmentId: "f0",
      display: "block",
      latex: "a+b",
      at: 0,
      cropAssetId: null,
      page: 2,
    });
    expect(result.decision).toBe("format-checked-latex");
    expect(result.decision).not.toBe("verified-latex");
  });

  it("falls back to source-crop when syntax fails and a crop exists", () => {
    const result = decideFormulaDisplay({
      fragmentId: "f0",
      display: "inline",
      latex: "\\frac{a}{b",
      at: 5,
      cropAssetId: assetId("asset-9"),
      page: 4,
    });
    expect(result.decision).toBe("source-crop");
    expect(result.latex).toBeNull();
    expect(result.crop).toEqual({
      fragmentId: "f0",
      at: 5,
      display: "inline",
      kind: "crop",
      assetId: assetId("asset-9"),
    });
  });

  it("treats a trailing odd backslash as damaged latex", () => {
    const result = decideFormulaDisplay({
      fragmentId: "f0",
      display: "inline",
      latex: "x+\\",
      at: 0,
      cropAssetId: null,
      page: 1,
    });
    expect(result.decision).toBe("page-placeholder");
  });

  it("falls back to page-placeholder when syntax fails and the crop is missing", () => {
    const result = decideFormulaDisplay({
      fragmentId: "f1",
      display: "block",
      latex: "\\left(x",
      at: 1,
      cropAssetId: null,
      page: 8,
    });
    expect(result).toEqual({
      decision: "page-placeholder",
      latex: null,
      crop: {
        fragmentId: "f1",
        at: 1,
        display: "block",
        kind: "page_link",
        page: 8,
      },
      mark: null,
    });
  });
});
