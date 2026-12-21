import type { FormulaDisplayDecision } from "./formula-digest.js";

export type FragmentDisplay = "inline" | "block";

export type FormulaFragment = Readonly<{
  id: string;
  token: string;
  kind: "formula";
  display: FragmentDisplay;
  decision: FormulaDisplayDecision;
  latex: string | null;
  assetId: string | null;
  assetHash: string | null;
  page: number | null;
}>;

export type CodeFragment = Readonly<{
  id: string;
  token: string;
  kind: "code";
  display: FragmentDisplay;
  text: string;
}>;

export type LiteralFragment = Readonly<{
  id: string;
  token: string;
  kind: "literal";
  text: string;
}>;

export type ProtectedFragment =
  | FormulaFragment
  | CodeFragment
  | LiteralFragment;

export type FormulaProtectInput = Readonly<{
  start: number;
  end: number;
  display: FragmentDisplay;
  decision: FormulaDisplayDecision;
  latex: string | null;
  assetId: string | null;
  assetHash: string | null;
  page: number | null;
}>;

export function formulaToken(index: number): string {
  return `⟦f${String(index)}⟧`;
}

export function codeToken(index: number): string {
  return `⟦c${String(index)}⟧`;
}

export function literalToken(index: number): string {
  return `⟦l${String(index)}⟧`;
}
