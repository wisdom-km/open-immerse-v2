import type { FormulaDisplayDecision } from "./formula-digest.js";

export type TranslationFormulaMark =
  | "verified"
  | "source_checked"
  | "format_checked";

export type FormulaMarkInput = Readonly<{
  fragmentId: string;
  decision: FormulaDisplayDecision;
}>;

export type FormulaMarkView = Readonly<{
  fragmentId: string;
  mark: TranslationFormulaMark;
}>;

/**
 * 固定规则：源码核对当前不算已核验。
 * `source-check-standing` 尚未落地，这里不引用该文件。
 */
export function formulaMarkFromDecision(
  decision: FormulaDisplayDecision,
): TranslationFormulaMark | null {
  if (decision === "verified-latex") {
    return "verified";
  }
  if (decision === "source-checked-latex") {
    return "source_checked";
  }
  if (decision === "format-checked-latex") {
    return "format_checked";
  }
  return null;
}

/** 只给写成 LaTeX 的公式片段打标；裁图与占位框不进标记表。 */
export function formulaMarksFromDecisions(
  formulas: readonly FormulaMarkInput[],
): readonly FormulaMarkView[] {
  const marks: FormulaMarkView[] = [];
  for (const formula of formulas) {
    const mark = formulaMarkFromDecision(formula.decision);
    if (mark !== null) {
      marks.push({ fragmentId: formula.fragmentId, mark });
    }
  }
  return marks;
}
