import { canonicalJson } from "./canonical.js";
import { sha256Hex } from "./sha256.js";
import {
  FORMULA_SPAN_VERSION,
  PLACEHOLDER_PROTOCOL_VERSION,
} from "./versions.js";

export type FormulaDisplayDecision =
  | "verified-latex"
  | "source-checked-latex"
  | "format-checked-latex"
  | "source-crop"
  | "page-placeholder";

export type FormulaWriting = "latex" | "crop" | "page_link";

export type FormulaDigestFragment =
  | Readonly<{
      kind: "formula";
      display: "inline" | "block";
      writing: "latex";
      latex: string;
    }>
  | Readonly<{
      kind: "formula";
      display: "inline" | "block";
      writing: "crop";
      assetHash: string;
    }>
  | Readonly<{
      kind: "formula";
      display: "inline" | "block";
      writing: "page_link";
      page: number;
    }>
  | Readonly<{
      kind: "number" | "citation" | "literal";
      text: string;
    }>;

/** 显示决定只映射到写入方式；已核验与否不进摘要。 */
export function writingFromDisplayDecision(
  decision: FormulaDisplayDecision,
): FormulaWriting {
  if (decision === "source-crop") {
    return "crop";
  }
  if (decision === "page-placeholder") {
    return "page_link";
  }
  return "latex";
}

function normalizeLatex(latex: string): string {
  return latex.replace(/\s+/g, " ").trim();
}

function canonicalFragment(fragment: FormulaDigestFragment): unknown {
  if (fragment.kind !== "formula") {
    return { kind: fragment.kind, text: fragment.text };
  }
  if (fragment.writing === "latex") {
    return {
      display: fragment.display,
      kind: "formula",
      latex: normalizeLatex(fragment.latex),
      writing: "latex",
    };
  }
  if (fragment.writing === "crop") {
    return {
      assetHash: fragment.assetHash,
      display: fragment.display,
      kind: "formula",
      writing: "crop",
    };
  }
  return {
    display: fragment.display,
    kind: "formula",
    page: fragment.page,
    writing: "page_link",
  };
}

/** 受保护片段按出现顺序规范化后的 SHA-256。 */
export function computeFormulaDigest(
  fragments: readonly FormulaDigestFragment[],
): string {
  return sha256Hex(
    canonicalJson({
      formulaSpanVersion: FORMULA_SPAN_VERSION,
      fragments: fragments.map(canonicalFragment),
      placeholderProtocolVersion: PLACEHOLDER_PROTOCOL_VERSION,
    }),
  );
}
