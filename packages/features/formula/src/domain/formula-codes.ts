export const FORMULA_CHECK_CODES = [
  "delimiter_unpaired",
  "delimiter_empty",
  "brace_unbalanced",
  "control_char",
  "damaged_latex",
  "untrusted_command",
  "formula_too_long",
  "placeholder_unknown",
  "placeholder_modified",
  "placeholder_count",
  "placeholder_order",
  "formula_count",
  "formula_mismatch",
  "display_mismatch",
] as const;

export type FormulaCheckCode = (typeof FORMULA_CHECK_CODES)[number];

export type FormulaCheckFailure = Readonly<{
  code: FormulaCheckCode;
}>;
