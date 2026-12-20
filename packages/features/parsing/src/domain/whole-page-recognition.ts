import type {
  PageTextLayerExtract,
  WholePageBlock,
  WholePageRecognition,
} from "@oi/contracts";

import { extractFormulaSpans } from "./formula-spans/formula-spans.js";
import { normalizeWholePageBlock } from "./whole-page-block.js";
import { sortWholePageBlocks } from "./whole-page-order.js";
import { readWholePageTextLayer } from "./whole-page-text-layer.js";

export function normalizeWholePageRecognition(
  raw: unknown,
  page: number,
  extract: PageTextLayerExtract,
): WholePageRecognition {
  const view = readWholePageTextLayer(extract);
  const blocks = collectBlocks(raw, page).map((block) =>
    fillFormulaLatex(block, view.formulaTexts),
  );
  return {
    page,
    blocks: sortWholePageBlocks(blocks),
  };
}

function collectBlocks(raw: unknown, page: number): WholePageBlock[] {
  const items = blockItems(raw);
  const blocks: WholePageBlock[] = [];
  for (let index = 0; index < items.length; index += 1) {
    const block = normalizeWholePageBlock(
      items[index],
      fallbackBlockId(page, index),
    );
    if (block !== null) {
      blocks.push(block);
    }
  }
  return uniquifyIds(blocks, page);
}

function blockItems(raw: unknown): readonly unknown[] {
  if (Array.isArray(raw)) {
    return raw;
  }
  if (!isRecord(raw)) {
    return [];
  }
  if (Array.isArray(raw.blocks)) {
    return raw.blocks;
  }
  return [];
}

function fillFormulaLatex(
  block: WholePageBlock,
  formulaTexts: readonly string[],
): WholePageBlock {
  if (block.kind !== "formula_inline" && block.kind !== "formula_display") {
    return block;
  }
  if (block.latex !== null) {
    return block;
  }
  const fromText =
    block.text === null ? null : firstFormula(block.text, formulaTexts);
  if (fromText === null) {
    return block;
  }
  return { ...block, latex: fromText };
}

function firstFormula(
  text: string,
  formulaTexts: readonly string[],
): string | null {
  const spans = extractFormulaSpans(text).spans;
  const first = spans[0];
  if (first !== undefined) {
    return first.text;
  }
  const matched = formulaTexts.find((item) => text.includes(item));
  return matched ?? null;
}

function uniquifyIds(
  blocks: readonly WholePageBlock[],
  page: number,
): WholePageBlock[] {
  const seen = new Map<string, number>();
  return blocks.map((block, index) => {
    const count = (seen.get(block.blockId) ?? 0) + 1;
    seen.set(block.blockId, count);
    if (count === 1) {
      return block;
    }
    return {
      ...block,
      blockId: `${fallbackBlockId(page, index)}-${String(count)}`,
    };
  });
}

function fallbackBlockId(page: number, index: number): string {
  return `wp-p${String(page)}-${String(index + 1)}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
