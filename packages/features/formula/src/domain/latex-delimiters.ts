import type { Result } from "@oi/kernel";

import type { FormulaCheckFailure } from "./formula-codes.js";

export type MathDisplay = "inline" | "block";

export type MathSpan = Readonly<{
  start: number;
  end: number;
  display: MathDisplay;
  tex: string;
}>;

export function scanMathDelimiters(
  source: string,
): Result<readonly MathSpan[], FormulaCheckFailure> {
  const spans: MathSpan[] = [];
  let index = 0;
  while (index < source.length) {
    if (source[index] !== "$" || isEscaped(source, index)) {
      index += 1;
      continue;
    }
    const taken = takeMath(source, index);
    if (!taken.ok) {
      return taken;
    }
    spans.push(taken.value);
    index = taken.value.end;
  }
  return { ok: true, value: spans };
}

function takeMath(
  source: string,
  index: number,
): Result<MathSpan, FormulaCheckFailure> {
  if (source[index + 1] === "$") {
    return takeDisplay(source, index);
  }
  return takeInline(source, index);
}

function takeDisplay(
  source: string,
  index: number,
): Result<MathSpan, FormulaCheckFailure> {
  const close = findDisplayClose(source, index + 2);
  if (close === null) {
    return fail("delimiter_unpaired");
  }
  if (source.slice(index + 2, close).trim().length === 0) {
    return fail("delimiter_empty");
  }
  return {
    ok: true,
    value: {
      start: index,
      end: close + 2,
      display: "block",
      tex: source.slice(index + 2, close),
    },
  };
}

function takeInline(
  source: string,
  index: number,
): Result<MathSpan, FormulaCheckFailure> {
  const close = findInlineClose(source, index + 1);
  if (close === null) {
    return fail("delimiter_unpaired");
  }
  if (source.slice(index + 1, close).trim().length === 0) {
    return fail("delimiter_empty");
  }
  return {
    ok: true,
    value: {
      start: index,
      end: close + 1,
      display: "inline",
      tex: source.slice(index + 1, close),
    },
  };
}

function findDisplayClose(source: string, from: number): number | null {
  let index = from;
  while (index < source.length - 1) {
    if (
      source[index] === "$" &&
      source[index + 1] === "$" &&
      !isEscaped(source, index)
    ) {
      return index;
    }
    index += 1;
  }
  return null;
}

function findInlineClose(source: string, from: number): number | null {
  const lineEnd = source.indexOf("\n", from);
  const limit = lineEnd === -1 ? source.length : lineEnd;
  let index = from;
  while (index < limit) {
    if (source[index] === "$" && !isEscaped(source, index)) {
      if (source[index + 1] === "$") {
        return null;
      }
      return index;
    }
    index += 1;
  }
  return null;
}

function isEscaped(source: string, index: number): boolean {
  let slashes = 0;
  let cursor = index - 1;
  while (cursor >= 0 && source[cursor] === "\\") {
    slashes += 1;
    cursor -= 1;
  }
  return slashes % 2 === 1;
}

function fail(
  code: FormulaCheckFailure["code"],
): Result<MathSpan, FormulaCheckFailure> {
  return { ok: false, error: { code } };
}
