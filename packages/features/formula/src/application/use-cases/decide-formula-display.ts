import {
  decideFormulaDisplay as decideFormulaDisplayRule,
  type FormulaDisplayInput,
  type FormulaDisplayResult,
} from "../../domain/display-fallback.js";

export type {
  FormulaDisplayDecision,
  FormulaDisplayInput,
  FormulaDisplayResult,
} from "../../domain/display-fallback.js";

export function decideFormulaDisplay(
  input: FormulaDisplayInput,
): FormulaDisplayResult {
  return decideFormulaDisplayRule(input);
}
