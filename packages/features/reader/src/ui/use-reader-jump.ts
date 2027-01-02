import { useCallback } from "react";

import { clampPage } from "../pure.js";
import { highlightAnchor } from "./anchor-highlight.js";
import type { ReaderAnchorJump } from "./use-bound-nav.js";

export function useReaderJump(input: {
  readonly pageCount: number | undefined;
  readonly jump: (page: number) => void;
}): {
  readonly jumpToPage: (page: number) => void;
  readonly jumpToAnchor: (anchor: ReaderAnchorJump) => void;
} {
  const pageCount = input.pageCount;
  const jump = input.jump;
  const jumpToPage = useCallback(
    (page: number) => {
      if (pageCount === undefined) {
        return;
      }
      const target = clampPage(page, pageCount);
      if (target === undefined) {
        return;
      }
      jump(target);
    },
    [jump, pageCount],
  );
  const jumpToAnchor = useCallback(
    (anchor: ReaderAnchorJump) => {
      jumpToPage(anchor.page);
      highlightAnchor(
        anchor.blockId === undefined
          ? { page: anchor.page }
          : { page: anchor.page, blockId: anchor.blockId },
      );
    },
    [jumpToPage],
  );
  return { jumpToPage, jumpToAnchor };
}
