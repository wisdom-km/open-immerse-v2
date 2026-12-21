import type {
  FormulaCropRef,
  MdDocument,
  StoredTranslationBlock,
  TranslationBlockView,
} from "@oi/contracts";
import type { Result } from "@oi/kernel";

import type { MarkdownRenderer } from "../ports/markdown-renderer.js";
import type { TranslationStore } from "../ports/translation-store.js";
import {
  projectBlockView,
  shouldRenderShownMarkdown,
} from "../../domain/block-view.js";
import {
  formulaMarksFromDecisions,
  type FormulaMarkInput,
} from "../../domain/formula-mark.js";
import {
  insertFormulaCrops,
  type TranslationCropRef,
} from "../../domain/insert-formula-crops.js";

export type GetBlocksFormula = FormulaMarkInput;

export type GetBlocksCurrentBlock = Readonly<{
  sourceBlockId: string;
  formulaDigest: string;
  formulas: readonly GetBlocksFormula[];
}>;

export type GetBlocksInput = Readonly<{
  documentId: string;
  revisionId: string;
  currentRevisionId: string | null;
  sourceBlockIds?: readonly string[];
  currentBlocks: readonly GetBlocksCurrentBlock[];
}>;

export type GetBlocksError =
  | Readonly<{ code: "not_found" }>
  | Readonly<{ code: "revision_stale"; currentRevisionId: string }>;

export type GetBlocks = (
  input: GetBlocksInput,
) => Result<readonly TranslationBlockView[], GetBlocksError>;

export type GetBlocksDeps = Readonly<{
  store: TranslationStore;
  markdown: MarkdownRenderer;
}>;

export function createGetBlocks(deps: GetBlocksDeps): GetBlocks {
  return (input) => getBlocks(deps, input);
}

function getBlocks(
  deps: GetBlocksDeps,
  input: GetBlocksInput,
): Result<readonly TranslationBlockView[], GetBlocksError> {
  if (input.currentRevisionId === null) {
    return { ok: false, error: { code: "not_found" } };
  }
  if (input.currentRevisionId !== input.revisionId) {
    return {
      ok: false,
      error: {
        code: "revision_stale",
        currentRevisionId: input.currentRevisionId,
      },
    };
  }
  const currentById = new Map(
    input.currentBlocks.map((block) => [block.sourceBlockId, block]),
  );
  const views: TranslationBlockView[] = [];
  for (const sourceBlockId of orderedIds(deps.store, input)) {
    const view = viewForBlock(deps, input, sourceBlockId, currentById);
    if (view !== null) {
      views.push(view);
    }
  }
  return { ok: true, value: views };
}

function orderedIds(
  store: TranslationStore,
  input: GetBlocksInput,
): readonly string[] {
  const wanted =
    input.sourceBlockIds === undefined ? null : new Set(input.sourceBlockIds);
  const seen = new Set<string>();
  const ids: string[] = [];
  for (const block of input.currentBlocks) {
    if (wanted !== null && !wanted.has(block.sourceBlockId)) {
      continue;
    }
    if (!seen.has(block.sourceBlockId)) {
      seen.add(block.sourceBlockId);
      ids.push(block.sourceBlockId);
    }
  }
  for (const block of store.listRevisionBlocks(
    input.documentId,
    input.revisionId,
  )) {
    if (wanted !== null && !wanted.has(block.sourceBlockId)) {
      continue;
    }
    if (!seen.has(block.sourceBlockId)) {
      seen.add(block.sourceBlockId);
      ids.push(block.sourceBlockId);
    }
  }
  return ids;
}

function viewForBlock(
  deps: GetBlocksDeps,
  input: GetBlocksInput,
  sourceBlockId: string,
  currentById: ReadonlyMap<string, GetBlocksCurrentBlock>,
): TranslationBlockView | null {
  const versions = deps.store.listBlockVersions(
    input.documentId,
    input.revisionId,
    sourceBlockId,
  );
  const current = currentById.get(sourceBlockId);
  const projected = projectBlockView(versions, current?.formulaDigest);
  if (projected === null) {
    return null;
  }
  const shown = projected.shown;
  const render = shouldRenderShownMarkdown(projected.display, shown);
  return {
    display: projected.display,
    shown,
    latest: projected.latest,
    doc: render ? renderShown(deps.markdown, shown) : null,
    formulaMarks: render
      ? formulaMarksFromDecisions(current?.formulas ?? [])
      : [],
  };
}

function renderShown(
  markdown: MarkdownRenderer,
  shown: StoredTranslationBlock,
): MdDocument {
  const parsed = markdown.render(shown.markdown ?? "", "translation");
  return insertFormulaCrops(parsed, cropRefs(shown.crops));
}

function cropRefs(
  crops: readonly FormulaCropRef[],
): readonly TranslationCropRef[] {
  return crops.map((crop) =>
    crop.kind === "page_link"
      ? {
          fragmentId: crop.fragmentId,
          at: crop.at,
          display: crop.display,
          kind: "page_link",
          page: crop.page,
        }
      : {
          fragmentId: crop.fragmentId,
          at: crop.at,
          display: crop.display,
          kind: "crop",
          assetId: crop.assetId,
        },
  );
}
