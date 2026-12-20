import type { ProtectedFragment } from "./protected-fragment.js";

export type RestoredCrop = Readonly<{
  fragmentId: string;
  at: number;
  display: "inline" | "block";
  kind: "crop" | "page_link";
  assetId: string | null;
  page: number | null;
}>;

export type RestoreMarkdownResult = Readonly<{
  markdown: string;
  crops: readonly RestoredCrop[];
}>;

const TOKEN = /⟦[fcl]\d+⟧/g;

/** 先转义模型文字，再按映射表还原占位符。 */
export function restoreMarkdown(
  translatedText: string,
  fragments: readonly ProtectedFragment[],
): RestoreMarkdownResult {
  const byToken = new Map(
    fragments.map((fragment) => [fragment.token, fragment]),
  );
  const crops: RestoredCrop[] = [];
  let markdown = "";
  let cursor = 0;
  const matcher = new RegExp(TOKEN.source, "g");
  let match = matcher.exec(translatedText);
  while (match !== null) {
    markdown += escapeModelText(translatedText.slice(cursor, match.index));
    const fragment = byToken.get(match[0]);
    if (fragment !== undefined) {
      markdown += restoreFragment(fragment, markdown.length, crops);
    }
    cursor = match.index + match[0].length;
    match = matcher.exec(translatedText);
  }
  markdown += escapeModelText(translatedText.slice(cursor));
  return { markdown, crops };
}

function restoreFragment(
  fragment: ProtectedFragment,
  at: number,
  crops: RestoredCrop[],
): string {
  if (fragment.kind === "literal" || fragment.kind === "code") {
    return fragment.text;
  }
  if (writesLatex(fragment.decision) && fragment.latex !== null) {
    return wrapLatex(fragment.latex, fragment.display);
  }
  crops.push(cropRef(fragment, at));
  return "";
}

function writesLatex(decision: FormulaFragmentDecision): boolean {
  return (
    decision === "verified-latex" ||
    decision === "source-checked-latex" ||
    decision === "format-checked-latex"
  );
}

type FormulaFragmentDecision = Extract<
  ProtectedFragment,
  { kind: "formula" }
>["decision"];

function wrapLatex(latex: string, display: "inline" | "block"): string {
  if (display === "block") {
    return `\n$$\n${latex}\n$$\n`;
  }
  return `$${latex}$`;
}

function cropRef(
  fragment: Extract<ProtectedFragment, { kind: "formula" }>,
  at: number,
): RestoredCrop {
  if (fragment.decision === "page-placeholder") {
    return {
      fragmentId: fragment.id,
      at,
      display: fragment.display,
      kind: "page_link",
      assetId: null,
      page: fragment.page,
    };
  }
  return {
    fragmentId: fragment.id,
    at,
    display: fragment.display,
    kind: "crop",
    assetId: fragment.assetId,
    page: null,
  };
}

/** CommonMark 反斜杠转义：模型文字里的标记不得变成结构。 */
export function escapeModelText(text: string): string {
  const escaped = text
    .replace(/\\/g, "\\\\")
    .replace(/\$/g, "\\$")
    .replace(/</g, "\\<")
    .replace(/&/g, "\\&")
    .replace(/\[\[/g, "\\[\\[");
  return escaped
    .split("\n")
    .map((line) => escapeLineStart(line))
    .join("\n");
}

function escapeLineStart(line: string): string {
  return line.replace(/^(#{1,6}|>|[-+*]|\d+[.)])(\s|$)/, "\\$1$2");
}
