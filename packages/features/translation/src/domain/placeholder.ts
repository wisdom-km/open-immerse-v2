import type {
  FormulaProtectInput,
  ProtectedFragment,
} from "./protected-fragment.js";
import { codeToken, formulaToken, literalToken } from "./protected-fragment.js";

export type {
  FormulaProtectInput,
  ProtectedFragment,
} from "./protected-fragment.js";
export { codeToken, formulaToken, literalToken } from "./protected-fragment.js";

export type ExtractPlaceholdersInput = Readonly<{
  sourceText: string;
  formulas?: readonly FormulaProtectInput[];
}>;

export type ExtractPlaceholdersResult = Readonly<{
  placeholderText: string;
  fragments: readonly ProtectedFragment[];
}>;

type Span = Readonly<{
  start: number;
  end: number;
  take: (counters: Counters) => ProtectedFragment;
}>;

type Counters = {
  formula: number;
  code: number;
  literal: number;
};

const FENCE = /```[\s\S]*?```/g;
const DISPLAY_MATH = /\$\$[\s\S]+?\$\$/g;
const INLINE_CODE = /`[^`\n]+`/g;
const INLINE_MATH = /(?<!\$)\$(?!\$)(?:\\\$|[^$\n])+?\$(?!\$)/g;

/** 抽出公式、代码与原文括号字面量，生成稳定占位文本与映射表。 */
export function extractPlaceholders(
  input: ExtractPlaceholdersInput,
): ExtractPlaceholdersResult {
  const spans = collectSpans(input.sourceText, input.formulas ?? []);
  return materialize(input.sourceText, spans);
}

/** 去掉占位符后只剩空白与标点时，视为纯公式块。 */
export function isIdentityPlaceholderText(placeholderText: string): boolean {
  const stripped = placeholderText.replace(/⟦[fcl]\d+⟧/g, "");
  return stripped.replace(/[\s\p{P}\p{S}]/gu, "").length === 0;
}

function collectSpans(
  sourceText: string,
  formulas: readonly FormulaProtectInput[],
): Span[] {
  const claimed = formulaSpans(sourceText, formulas);
  const occupied = claimed.map((span) => [span.start, span.end] as const);
  const scanned = [
    ...matchSpans(sourceText, FENCE, occupied, codeTake("block")),
    ...matchSpans(sourceText, DISPLAY_MATH, occupied, mathTake("block")),
    ...matchSpans(sourceText, INLINE_CODE, occupied, codeTake("inline")),
    ...matchSpans(sourceText, INLINE_MATH, occupied, mathTake("inline")),
    ...literalSpans(sourceText, occupied),
  ];
  return [...claimed, ...scanned].sort(
    (left, right) => left.start - right.start,
  );
}

function formulaSpans(
  sourceText: string,
  formulas: readonly FormulaProtectInput[],
): Span[] {
  return formulas
    .filter((item) => validRange(sourceText, item.start, item.end))
    .map((item) => ({
      start: item.start,
      end: item.end,
      take: (counters: Counters) => formulaFragment(counters, item),
    }));
}

function matchSpans(
  sourceText: string,
  pattern: RegExp,
  occupied: Array<readonly [number, number]>,
  take: (text: string) => (counters: Counters) => ProtectedFragment,
): Span[] {
  const spans: Span[] = [];
  const matcher = new RegExp(pattern.source, pattern.flags);
  let match = matcher.exec(sourceText);
  while (match !== null) {
    const start = match.index;
    const end = start + match[0].length;
    if (!overlaps(occupied, start, end)) {
      occupied.push([start, end]);
      spans.push({ start, end, take: take(match[0]) });
    }
    match = matcher.exec(sourceText);
  }
  return spans;
}

function literalSpans(
  sourceText: string,
  occupied: Array<readonly [number, number]>,
): Span[] {
  const spans: Span[] = [];
  for (let index = 0; index < sourceText.length; index += 1) {
    const char = sourceText[index];
    if (char !== "⟦" && char !== "⟧") {
      continue;
    }
    if (overlaps(occupied, index, index + 1)) {
      continue;
    }
    occupied.push([index, index + 1]);
    spans.push({
      start: index,
      end: index + 1,
      take: (counters) => literalFragment(counters, char),
    });
  }
  return spans;
}

function materialize(
  sourceText: string,
  spans: readonly Span[],
): ExtractPlaceholdersResult {
  const counters: Counters = { formula: 0, code: 0, literal: 0 };
  const fragments: ProtectedFragment[] = [];
  let cursor = 0;
  let placeholderText = "";
  for (const span of spans) {
    placeholderText += sourceText.slice(cursor, span.start);
    const fragment = span.take(counters);
    fragments.push(fragment);
    placeholderText += fragment.token;
    cursor = span.end;
  }
  placeholderText += sourceText.slice(cursor);
  return { placeholderText, fragments };
}

function formulaFragment(
  counters: Counters,
  item: FormulaProtectInput,
): ProtectedFragment {
  counters.formula += 1;
  const id = `f${String(counters.formula)}`;
  return {
    id,
    token: formulaToken(counters.formula),
    kind: "formula",
    display: item.display,
    decision: item.decision,
    latex: item.latex,
    assetId: item.assetId,
    assetHash: item.assetHash,
    page: item.page,
  };
}

function mathTake(
  display: "inline" | "block",
): (text: string) => (counters: Counters) => ProtectedFragment {
  return (text) => (counters) => {
    counters.formula += 1;
    return {
      id: `f${String(counters.formula)}`,
      token: formulaToken(counters.formula),
      kind: "formula",
      display,
      decision: "format-checked-latex",
      latex: unwrapMath(text, display),
      assetId: null,
      assetHash: null,
      page: null,
    };
  };
}

function codeTake(
  display: "inline" | "block",
): (text: string) => (counters: Counters) => ProtectedFragment {
  return (text) => (counters) => {
    counters.code += 1;
    return {
      id: `c${String(counters.code)}`,
      token: codeToken(counters.code),
      kind: "code",
      display,
      text,
    };
  };
}

function literalFragment(counters: Counters, text: string): ProtectedFragment {
  counters.literal += 1;
  return {
    id: `l${String(counters.literal)}`,
    token: literalToken(counters.literal),
    kind: "literal",
    text,
  };
}

function unwrapMath(text: string, display: "inline" | "block"): string {
  if (display === "block" && text.startsWith("$$") && text.endsWith("$$")) {
    return text.slice(2, -2);
  }
  if (text.startsWith("$") && text.endsWith("$")) {
    return text.slice(1, -1);
  }
  return text;
}

function validRange(text: string, start: number, end: number): boolean {
  return (
    Number.isInteger(start) &&
    Number.isInteger(end) &&
    start >= 0 &&
    end > start &&
    end <= text.length
  );
}

function overlaps(
  occupied: ReadonlyArray<readonly [number, number]>,
  start: number,
  end: number,
): boolean {
  return occupied.some(([from, to]) => start < to && end > from);
}
