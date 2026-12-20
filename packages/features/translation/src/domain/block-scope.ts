import type { TranslationBlockKind } from "./cache-key.js";

export type SourceBlockKind =
  | TranslationBlockKind
  | "table"
  | "figure"
  | "formula_inline"
  | "formula_display"
  | "other";

const TRANSLATABLE: ReadonlySet<string> = new Set([
  "paragraph",
  "heading",
  "caption",
  "footnote",
  "list_item",
  "quote",
]);

/** 正文段落、标题、题注、脚注、列表项、引用块才是翻译块。 */
export function isTranslatableBlockKind(
  kind: SourceBlockKind,
): kind is TranslationBlockKind {
  return TRANSLATABLE.has(kind);
}
