import type { WholePageBlock } from "@oi/contracts";

/** Keep the model's reading order. Filtering already happened upstream. */
export function keepWholePageOrder(
  blocks: readonly WholePageBlock[],
): WholePageBlock[] {
  return blocks.slice();
}
