import { useEffect, useState, type RefObject } from "react";

import {
  readReaderSelection,
  selectionAnchor,
  type ReaderSelection,
  type SelectionAnchor,
} from "./reader-selection.js";

export function useReaderSelection(rootRef: RefObject<HTMLElement | null>): {
  readonly selection: ReaderSelection | undefined;
  readonly anchor: SelectionAnchor | undefined;
  readonly clear: () => void;
} {
  const [selection, setSelection] = useState<ReaderSelection | undefined>(
    undefined,
  );
  const [anchor, setAnchor] = useState<SelectionAnchor | undefined>(undefined);
  useEffect(() => {
    const sync = (): void => {
      const next = readReaderSelection(rootRef.current);
      setSelection(next);
      setAnchor(next === undefined ? undefined : selectionAnchor());
    };
    document.addEventListener("selectionchange", sync);
    return () => {
      document.removeEventListener("selectionchange", sync);
    };
  }, [rootRef]);
  return {
    selection,
    anchor,
    clear() {
      window.getSelection()?.removeAllRanges();
      setSelection(undefined);
      setAnchor(undefined);
    },
  };
}
