import type { AssetId, FormulaCropRef } from "@oi/contracts";

import { formulaBodyCode } from "./formula-syntax.js";

export type FormulaDisplayDecision =
  | "format-checked-latex"
  | "source-crop"
  | "page-placeholder";

export type FormulaDisplayInput = Readonly<{
  fragmentId: string;
  display: "inline" | "block";
  latex: string;
  at: number;
  cropAssetId: AssetId | null;
  page: number;
}>;

export type FormulaDisplayResult = Readonly<{
  decision: FormulaDisplayDecision;
  latex: string | null;
  crop: FormulaCropRef | null;
  mark: "format_checked" | null;
}>;

export function decideFormulaDisplay(
  input: FormulaDisplayInput,
): FormulaDisplayResult {
  if (formulaBodyCode(input.latex) === null) {
    return {
      decision: "format-checked-latex",
      latex: input.latex,
      crop: null,
      mark: "format_checked",
    };
  }
  return fallbackDisplay(input);
}

export function fallbackDisplay(
  input: FormulaDisplayInput,
): FormulaDisplayResult {
  if (input.cropAssetId !== null) {
    return {
      decision: "source-crop",
      latex: null,
      crop: {
        fragmentId: input.fragmentId,
        at: input.at,
        display: input.display,
        kind: "crop",
        assetId: input.cropAssetId,
      },
      mark: null,
    };
  }
  return {
    decision: "page-placeholder",
    latex: null,
    crop: {
      fragmentId: input.fragmentId,
      at: input.at,
      display: input.display,
      kind: "page_link",
      page: input.page,
    },
    mark: null,
  };
}
