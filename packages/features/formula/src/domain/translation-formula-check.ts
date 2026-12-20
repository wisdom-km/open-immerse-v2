import type { AssetId, FormulaCropRef } from "@oi/contracts";
import type { Result } from "@oi/kernel";

import { fallbackDisplay } from "./display-fallback.js";
import type { FormulaCheckCode } from "./formula-codes.js";
import { checkFormulaSyntax } from "./formula-syntax.js";
import {
  checkPlaceholders,
  leftoverPlaceholders,
} from "./placeholder-check.js";

export type FormulaCheckStage = "placeholder" | "restored";

export type ExpectedFormulaFragment = Readonly<{
  fragmentId: string;
  display: "inline" | "block";
  latex: string;
  placeholder: string;
  at: number;
  cropAssetId: AssetId | null;
  page: number;
}>;

export type TranslationFormulaCheckInput = Readonly<{
  markdown: string;
  expected: readonly ExpectedFormulaFragment[];
  stage: FormulaCheckStage;
}>;

export type TranslationFormulaCheckOk = Readonly<{
  failureKind: null;
  codes: readonly [];
  keepSource: false;
  crops: readonly [];
}>;

export type TranslationFormulaCheckFail = Readonly<{
  code: FormulaCheckCode;
  failureKind: "check_failed";
  codes: readonly FormulaCheckCode[];
  keepSource: true;
  crops: readonly FormulaCropRef[];
}>;

export function checkTranslatedFormulas(
  input: TranslationFormulaCheckInput,
): Result<TranslationFormulaCheckOk, TranslationFormulaCheckFail> {
  const failure = firstFailure(input);
  if (failure === null) {
    return {
      ok: true,
      value: {
        failureKind: null,
        codes: [],
        keepSource: false,
        crops: [],
      },
    };
  }
  return {
    ok: false,
    error: {
      code: failure,
      failureKind: "check_failed",
      codes: [failure],
      keepSource: true,
      crops: fallbackCrops(input.expected),
    },
  };
}

function firstFailure(
  input: TranslationFormulaCheckInput,
): FormulaCheckCode | null {
  if (input.stage === "placeholder") {
    return placeholderStageFailure(input);
  }
  return restoredStageFailure(input);
}

function placeholderStageFailure(
  input: TranslationFormulaCheckInput,
): FormulaCheckCode | null {
  const checked = checkPlaceholders(input.markdown, input.expected);
  if (!checked.ok) {
    return checked.error.code;
  }
  return null;
}

function restoredStageFailure(
  input: TranslationFormulaCheckInput,
): FormulaCheckCode | null {
  if (leftoverPlaceholders(input.markdown)) {
    return "placeholder_unknown";
  }
  const syntax = checkFormulaSyntax(input.markdown);
  if (!syntax.ok) {
    return syntax.error.code;
  }
  return restoredMatchFailure(syntax.value.spans, input.expected);
}

function restoredMatchFailure(
  spans: readonly Readonly<{ display: "inline" | "block"; tex: string }>[],
  expected: readonly ExpectedFormulaFragment[],
): FormulaCheckCode | null {
  if (spans.length !== expected.length) {
    return "formula_count";
  }
  for (let index = 0; index < expected.length; index += 1) {
    const want = expected[index];
    const got = spans[index];
    if (want === undefined || got === undefined) {
      return "formula_count";
    }
    if (got.display !== want.display) {
      return "display_mismatch";
    }
    if (got.tex !== want.latex) {
      return "formula_mismatch";
    }
  }
  return null;
}

function fallbackCrops(
  expected: readonly ExpectedFormulaFragment[],
): readonly FormulaCropRef[] {
  const crops: FormulaCropRef[] = [];
  for (const fragment of expected) {
    const decided = fallbackDisplay({
      fragmentId: fragment.fragmentId,
      display: fragment.display,
      latex: fragment.latex,
      at: fragment.at,
      cropAssetId: fragment.cropAssetId,
      page: fragment.page,
    });
    if (decided.crop !== null) {
      crops.push(decided.crop);
    }
  }
  return crops;
}
