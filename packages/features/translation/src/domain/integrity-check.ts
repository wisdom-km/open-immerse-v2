import type { ProtectedFragment } from "./protected-fragment.js";

export type IntegrityCode =
  | "empty_translation"
  | "placeholder_missing"
  | "placeholder_duplicate"
  | "placeholder_unknown"
  | "placeholder_modified"
  | "placeholder_order"
  | "number_mismatch"
  | "citation_mismatch"
  | "empty_citation";

export type IntegrityResult = Readonly<{
  ok: boolean;
  codes: readonly IntegrityCode[];
}>;

const TOKEN = /⟦[fcl]\d+⟧/g;
const LOOSE_TOKEN =
  /(?:⟦\s*[fcl]\s*\d+\s*⟧|⟦[fcl]\d+[^\]]*⟧|\[[fcl]\d+\]|\[\[?[fcl]\d+\]\]?|｛［]?[fcl]\d+[］｝]?|【[fcl]\d+】)/g;
const NUMBER = /-?\d+(?:\.\d+)?/g;
const CITATION = /\[\d+(?:\s*,\s*\d+)*\]/g;
const EMPTY_CITATION = /\[\s*,\s*\]|\[\s*\]/;

/** 校验译文占位符完整、顺序一致，并做非空、数字与引用检查。 */
export function checkTranslationIntegrity(
  sourcePlaceholderText: string,
  translatedText: string,
  fragments: readonly ProtectedFragment[],
): IntegrityResult {
  const codes: IntegrityCode[] = [];
  if (translatedText.trim().length === 0) {
    codes.push("empty_translation");
  }
  codes.push(
    ...placeholderCodes(sourcePlaceholderText, translatedText, fragments),
  );
  if (EMPTY_CITATION.test(translatedText)) {
    codes.push("empty_citation");
  }
  if (
    !sameTokens(numbersOf(sourcePlaceholderText), numbersOf(translatedText))
  ) {
    codes.push("number_mismatch");
  }
  if (
    !sameTokens(citationsOf(sourcePlaceholderText), citationsOf(translatedText))
  ) {
    codes.push("citation_mismatch");
  }
  return { ok: codes.length === 0, codes };
}

function placeholderCodes(
  sourcePlaceholderText: string,
  translatedText: string,
  fragments: readonly ProtectedFragment[],
): IntegrityCode[] {
  const expected = fragments.map((fragment) => fragment.token);
  const found = tokensOf(translatedText);
  const codes: IntegrityCode[] = [];
  if (hasModifiedPlaceholder(translatedText, expected)) {
    codes.push("placeholder_modified");
  }
  if (found.some((token) => !expected.includes(token))) {
    codes.push("placeholder_unknown");
  }
  if (expected.some((token) => countOf(found, token) === 0)) {
    codes.push("placeholder_missing");
  }
  if (expected.some((token) => countOf(found, token) > 1)) {
    codes.push("placeholder_duplicate");
  }
  if (
    found.length === expected.length &&
    found.some((token, index) => token !== expected[index])
  ) {
    codes.push("placeholder_order");
  }
  if (tokensOf(sourcePlaceholderText).join("\0") !== expected.join("\0")) {
    codes.push("placeholder_modified");
  }
  return unique(codes);
}

function hasModifiedPlaceholder(
  translatedText: string,
  expected: readonly string[],
): boolean {
  const exact = new Set(expected);
  const loose = translatedText.match(LOOSE_TOKEN) ?? [];
  if (loose.some((token) => !exact.has(token))) {
    return true;
  }
  return /⟦[^⟧]*⟧/.test(translatedText)
    ? [...translatedText.matchAll(/⟦[^⟧]*⟧/g)].some(
        (match) => !exact.has(match[0]),
      )
    : false;
}

function tokensOf(text: string): string[] {
  return text.match(TOKEN) ?? [];
}

function numbersOf(text: string): string[] {
  return stripTokens(text).match(NUMBER) ?? [];
}

function citationsOf(text: string): string[] {
  return stripTokens(text).match(CITATION) ?? [];
}

function stripTokens(text: string): string {
  return text.replace(TOKEN, " ");
}

function sameTokens(
  left: readonly string[],
  right: readonly string[],
): boolean {
  if (left.length !== right.length) {
    return false;
  }
  return left.every((token, index) => token === right[index]);
}

function countOf(tokens: readonly string[], token: string): number {
  return tokens.filter((item) => item === token).length;
}

function unique(codes: readonly IntegrityCode[]): IntegrityCode[] {
  return [...new Set(codes)];
}
