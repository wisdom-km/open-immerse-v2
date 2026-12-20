import type { FormulaDigestFragment } from "./formula-digest.js";
import { writingFromDisplayDecision } from "./formula-digest.js";
import type { ProtectedFragment } from "./protected-fragment.js";

/** 把受保护片段转成公式决定摘要的输入。 */
export function digestFragmentsFromProtected(
  fragments: readonly ProtectedFragment[],
): readonly FormulaDigestFragment[] {
  return fragments.map((fragment) => {
    if (fragment.kind !== "formula") {
      return { kind: "literal", text: fragment.text };
    }
    const writing = writingFromDisplayDecision(fragment.decision);
    if (writing === "crop") {
      return {
        kind: "formula",
        display: fragment.display,
        writing: "crop",
        assetHash: fragment.assetHash ?? "",
      };
    }
    if (writing === "page_link") {
      return {
        kind: "formula",
        display: fragment.display,
        writing: "page_link",
        page: fragment.page ?? 1,
      };
    }
    return {
      kind: "formula",
      display: fragment.display,
      writing: "latex",
      latex: fragment.latex ?? "",
    };
  });
}
