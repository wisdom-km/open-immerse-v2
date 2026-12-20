import type { Result } from "@oi/kernel";

import {
  checkTranslatedFormulas as checkTranslatedFormulasRule,
  type TranslationFormulaCheckFail,
  type TranslationFormulaCheckInput,
  type TranslationFormulaCheckOk,
} from "../../domain/translation-formula-check.js";

export type {
  ExpectedFormulaFragment,
  FormulaCheckStage,
  TranslationFormulaCheckFail,
  TranslationFormulaCheckInput,
  TranslationFormulaCheckOk,
} from "../../domain/translation-formula-check.js";

export function checkTranslatedFormulas(
  input: TranslationFormulaCheckInput,
): Result<TranslationFormulaCheckOk, TranslationFormulaCheckFail> {
  return checkTranslatedFormulasRule(input);
}
