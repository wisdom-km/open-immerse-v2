import {
  computeFormulaDigest,
  type GetBlocksCurrentBlock,
} from "@oi/feature-translation";

import type { PageAdopter } from "./ingest-local-types.js";

export type CurrentBlocksView = {
  readonly currentRevisionId: string | null;
  readonly currentBlocks: readonly GetBlocksCurrentBlock[];
};

/** 当前采用页是 getBlocks 的 currentBlocks 读视图来源。 */
export function readCurrentBlocks(
  adopter: PageAdopter,
  documentId: string,
  revisionId: string,
): CurrentBlocksView {
  const listed = adopter.listAdopted(documentId);
  if (!listed.ok || listed.value.length === 0) {
    return { currentRevisionId: null, currentBlocks: [] };
  }
  const matching = listed.value.filter(
    (page) => page.revisionId === revisionId,
  );
  const pages = matching.length > 0 ? matching : listed.value;
  const currentRevisionId =
    matching.length > 0 ? revisionId : (listed.value[0]?.revisionId ?? null);
  const currentBlocks: GetBlocksCurrentBlock[] = [];
  for (const page of pages) {
    for (const block of page.blocks) {
      currentBlocks.push({
        sourceBlockId: block.blockId,
        formulaDigest: digestFor(block),
        formulas: formulasFor(block),
      });
    }
  }
  return { currentRevisionId, currentBlocks };
}

function digestFor(block: {
  readonly kind: string;
  readonly latex: string | null;
}): string {
  return computeFormulaDigest(fragmentsFor(block));
}

function formulasFor(block: {
  readonly blockId: string;
  readonly kind: string;
  readonly latex: string | null;
}): GetBlocksCurrentBlock["formulas"] {
  if (!isFormula(block) || block.latex === null) {
    return [];
  }
  return [
    {
      fragmentId: block.blockId,
      decision: "format-checked-latex",
    },
  ];
}

function fragmentsFor(block: {
  readonly kind: string;
  readonly latex: string | null;
}): Parameters<typeof computeFormulaDigest>[0] {
  if (!isFormula(block) || block.latex === null) {
    return [];
  }
  return [
    {
      kind: "formula",
      display: block.kind === "formula_display" ? "block" : "inline",
      writing: "latex",
      latex: block.latex,
    },
  ];
}

function isFormula(block: { readonly kind: string }): boolean {
  return block.kind === "formula_inline" || block.kind === "formula_display";
}
