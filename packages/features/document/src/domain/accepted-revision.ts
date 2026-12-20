import type {
  AlignedWholePageBlock,
  BboxAlignKind,
  NormalizedBBox,
  WholePageBlockKind,
} from "@oi/contracts";

export type {
  AlignedWholePageBlock,
  BboxAlignKind,
  NormalizedBBox,
  WholePageBlockKind,
};

export type AdoptedPage = {
  readonly documentId: string;
  readonly page: number;
  readonly revisionId: string;
  readonly contentDigest: string;
  readonly blocks: readonly AlignedWholePageBlock[];
};

export function adoptedPageValid(page: AdoptedPage): boolean {
  if (page.documentId.length === 0 || page.revisionId.length === 0) {
    return false;
  }
  if (!Number.isInteger(page.page) || page.page < 1) {
    return false;
  }
  return uniqueBlockIds(page.blocks);
}

function uniqueBlockIds(blocks: readonly AlignedWholePageBlock[]): boolean {
  const seen = new Set<string>();
  for (const block of blocks) {
    if (block.blockId.length === 0 || seen.has(block.blockId)) {
      return false;
    }
    seen.add(block.blockId);
  }
  return true;
}
