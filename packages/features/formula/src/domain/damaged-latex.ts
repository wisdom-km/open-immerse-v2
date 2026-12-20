import { FORMULA_MAX_CHARS, UNTRUSTED_LATEX_COMMANDS } from "@oi/contracts";

import type { FormulaCheckCode } from "./formula-codes.js";

const LEFT = /\\left(?![A-Za-z])/;
const RIGHT = /\\right(?![A-Za-z])/;
const BEGIN = /\\begin\{([^{}]+)\}/g;
const END = /\\end\{([^{}]+)\}/g;

export function damagedLatexCode(tex: string): FormulaCheckCode | null {
  if (tex.trim().length === 0) {
    return "damaged_latex";
  }
  if (tex.length > FORMULA_MAX_CHARS) {
    return "formula_too_long";
  }
  if (hasUntrustedCommand(tex)) {
    return "untrusted_command";
  }
  if (endsWithOddBackslash(tex)) {
    return "damaged_latex";
  }
  if (!leftRightPaired(tex) || !environmentsPaired(tex)) {
    return "damaged_latex";
  }
  return null;
}

function hasUntrustedCommand(tex: string): boolean {
  return UNTRUSTED_LATEX_COMMANDS.some((command) => tex.includes(command));
}

function endsWithOddBackslash(tex: string): boolean {
  let count = 0;
  for (let index = tex.length - 1; index >= 0; index -= 1) {
    if (tex[index] !== "\\") {
      break;
    }
    count += 1;
  }
  return count % 2 === 1;
}

function leftRightPaired(tex: string): boolean {
  return countMatches(tex, LEFT) === countMatches(tex, RIGHT);
}

function countMatches(tex: string, pattern: RegExp): number {
  const flags = pattern.flags.includes("g")
    ? pattern.flags
    : `${pattern.flags}g`;
  const global = new RegExp(pattern.source, flags);
  return tex.match(global)?.length ?? 0;
}

function environmentsPaired(tex: string): boolean {
  const tokens = environmentTokens(tex);
  const stack: string[] = [];
  for (const token of tokens) {
    if (token.kind === "begin") {
      stack.push(token.name);
      continue;
    }
    const open = stack.pop();
    if (open !== token.name) {
      return false;
    }
  }
  return stack.length === 0;
}

function environmentTokens(
  tex: string,
): readonly Readonly<{ kind: "begin" | "end"; name: string }>[] {
  const found: { index: number; kind: "begin" | "end"; name: string }[] = [];
  collectEnv(tex, BEGIN, "begin", found);
  collectEnv(tex, END, "end", found);
  found.sort((left, right) => left.index - right.index);
  return found.map((item) => ({ kind: item.kind, name: item.name }));
}

function collectEnv(
  tex: string,
  pattern: RegExp,
  kind: "begin" | "end",
  found: { index: number; kind: "begin" | "end"; name: string }[],
): void {
  pattern.lastIndex = 0;
  let match = pattern.exec(tex);
  while (match !== null) {
    const name = match[1];
    if (name !== undefined) {
      found.push({ index: match.index, kind, name });
    }
    match = pattern.exec(tex);
  }
}
