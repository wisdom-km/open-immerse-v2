import type { Result } from "@oi/kernel";

import { bracesBalanced } from "./brace-balance.js";
import { hasIllegalControlChar } from "./control-chars.js";
import { damagedLatexCode } from "./damaged-latex.js";
import type { FormulaCheckFailure } from "./formula-codes.js";
import { scanMathDelimiters, type MathSpan } from "./latex-delimiters.js";

export type FormulaSyntaxOk = Readonly<{
  spans: readonly MathSpan[];
}>;

export function checkFormulaSyntax(
  markdown: string,
): Result<FormulaSyntaxOk, FormulaCheckFailure> {
  if (hasIllegalControlChar(markdown)) {
    return { ok: false, error: { code: "control_char" } };
  }
  const scanned = scanMathDelimiters(markdown);
  if (!scanned.ok) {
    return scanned;
  }
  for (const span of scanned.value) {
    const code = formulaBodyCode(span.tex);
    if (code !== null) {
      return { ok: false, error: { code } };
    }
  }
  return { ok: true, value: { spans: scanned.value } };
}

export function formulaBodyCode(
  tex: string,
): FormulaCheckFailure["code"] | null {
  if (hasIllegalControlChar(tex)) {
    return "control_char";
  }
  if (!bracesBalanced(tex)) {
    return "brace_unbalanced";
  }
  return damagedLatexCode(tex);
}
