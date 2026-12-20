import type { WholePageBlock } from "@oi/contracts";

export function sortWholePageBlocks(
  blocks: readonly WholePageBlock[],
): WholePageBlock[] {
  return blocks
    .map((block, index) => ({ block, index }))
    .sort(comparePlaced)
    .map((entry) => entry.block);
}

function comparePlaced(
  left: { block: WholePageBlock; index: number },
  right: { block: WholePageBlock; index: number },
): number {
  const leftBox = left.block.bbox;
  const rightBox = right.block.bbox;
  if (leftBox === null && rightBox === null) {
    return left.index - right.index;
  }
  if (leftBox === null) {
    return 1;
  }
  if (rightBox === null) {
    return -1;
  }
  if (leftBox.y !== rightBox.y) {
    return leftBox.y - rightBox.y;
  }
  if (leftBox.x !== rightBox.x) {
    return leftBox.x - rightBox.x;
  }
  return left.index - right.index;
}
