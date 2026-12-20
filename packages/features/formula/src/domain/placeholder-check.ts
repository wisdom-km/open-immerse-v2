import type { Result } from "@oi/kernel";

import type { FormulaCheckFailure } from "./formula-codes.js";

const PLACEHOLDER = /⟦f(\d+)⟧/g;
const PLACEHOLDER_LIKE = /⟦[^⟧]*⟧/g;

export type ExpectedPlaceholder = Readonly<{
  fragmentId: string;
  placeholder: string;
}>;

export function checkPlaceholders(
  text: string,
  expected: readonly ExpectedPlaceholder[],
): Result<readonly string[], FormulaCheckFailure> {
  const unknown = unknownPlaceholder(text, expected);
  if (unknown !== null) {
    return { ok: false, error: { code: unknown } };
  }
  const found = listPlaceholders(text);
  if (found.length !== expected.length) {
    return { ok: false, error: { code: "placeholder_count" } };
  }
  for (let index = 0; index < expected.length; index += 1) {
    const want = expected[index];
    const got = found[index];
    if (want === undefined || got === undefined || want.placeholder !== got) {
      return { ok: false, error: { code: "placeholder_order" } };
    }
  }
  return { ok: true, value: found };
}

export function leftoverPlaceholders(text: string): boolean {
  PLACEHOLDER_LIKE.lastIndex = 0;
  return PLACEHOLDER_LIKE.test(text);
}

function unknownPlaceholder(
  text: string,
  expected: readonly ExpectedPlaceholder[],
): FormulaCheckFailure["code"] | null {
  const allowed = new Set(expected.map((item) => item.placeholder));
  PLACEHOLDER_LIKE.lastIndex = 0;
  let match = PLACEHOLDER_LIKE.exec(text);
  while (match !== null) {
    const token = match[0];
    if (!allowed.has(token)) {
      return token.startsWith("⟦f")
        ? "placeholder_unknown"
        : "placeholder_modified";
    }
    match = PLACEHOLDER_LIKE.exec(text);
  }
  return modifiedPlaceholder(text);
}

function modifiedPlaceholder(text: string): FormulaCheckFailure["code"] | null {
  if (/⟦\s*f\d+\s*⟧/.test(text) && /⟦\s+f|f\d+\s+⟧/.test(text)) {
    return "placeholder_modified";
  }
  if (/\[\[f\d+\]\]/.test(text) || /\[f\d+\]/.test(text)) {
    return "placeholder_modified";
  }
  return null;
}

function listPlaceholders(text: string): readonly string[] {
  const found: string[] = [];
  PLACEHOLDER.lastIndex = 0;
  let match = PLACEHOLDER.exec(text);
  while (match !== null) {
    found.push(match[0]);
    match = PLACEHOLDER.exec(text);
  }
  return found;
}
