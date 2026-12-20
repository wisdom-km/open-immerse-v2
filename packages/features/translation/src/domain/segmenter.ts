export type SegmentBlock = Readonly<{
  id: string;
  text: string;
}>;

export type SegmentBatch = Readonly<{
  blocks: readonly SegmentBlock[];
}>;

export type SegmentTooLong = Readonly<{
  id: string;
  code: "block_too_long";
}>;

export type SegmentResult = Readonly<{
  batches: readonly SegmentBatch[];
  tooLong: readonly SegmentTooLong[];
}>;

export type SegmentLimits = Readonly<{
  batchLimit: number;
  hardLimit: number;
}>;

function blockSize(block: SegmentBlock): number {
  return block.text.length;
}

/**
 * 只按窗口把块分批：不切开、不合并、不改写块。
 * 单块超过 batchLimit 时整块单独成批；超过 hardLimit 时记 block_too_long。
 */
export function segmentBlocks(
  blocks: readonly SegmentBlock[],
  limits: SegmentLimits,
): SegmentResult {
  const batches: SegmentBatch[] = [];
  const tooLong: SegmentTooLong[] = [];
  let current: SegmentBlock[] = [];
  let currentSize = 0;

  const flush = (): void => {
    if (current.length === 0) {
      return;
    }
    batches.push({ blocks: current });
    current = [];
    currentSize = 0;
  };

  for (const block of blocks) {
    const size = blockSize(block);
    if (size > limits.hardLimit) {
      flush();
      tooLong.push({ id: block.id, code: "block_too_long" });
      continue;
    }
    if (size > limits.batchLimit) {
      flush();
      batches.push({ blocks: [block] });
      continue;
    }
    if (currentSize + size > limits.batchLimit) {
      flush();
    }
    current.push(block);
    currentSize += size;
  }
  flush();
  return { batches, tooLong };
}
