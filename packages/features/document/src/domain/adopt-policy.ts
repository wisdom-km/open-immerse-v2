import type { AlignedWholePageBlock } from "@oi/contracts";

import { fnv1a36 } from "./block-id.js";

export function contentDigest(
  page: number,
  blocks: readonly AlignedWholePageBlock[],
): string {
  return fnv1a36(digestSeed(page, blocks));
}

export function revisionIdForDigest(digest: string): string {
  return `r1-${digest}`;
}

export function sameAdoptedContent(
  storedDigest: string,
  nextDigest: string,
): boolean {
  return storedDigest === nextDigest;
}

function digestSeed(
  page: number,
  blocks: readonly AlignedWholePageBlock[],
): string {
  const parts = blocks.map((block, index) => blockSeed(index, block));
  return `${String(page)}|${parts.join(";")}`;
}

function blockSeed(index: number, block: AlignedWholePageBlock): string {
  return [
    String(index),
    block.blockId,
    block.kind,
    block.text ?? "",
    block.latex ?? "",
    boxSeed(block.bbox),
    boxSeed(block.alignedBBox),
    block.alignment,
  ].join("|");
}

function boxSeed(box: AlignedWholePageBlock["bbox"]): string {
  if (box === null) {
    return "null";
  }
  return `${String(box.x)},${String(box.y)},${String(box.width)},${String(box.height)}`;
}
