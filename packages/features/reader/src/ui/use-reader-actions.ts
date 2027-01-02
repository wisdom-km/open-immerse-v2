import { useCallback, type RefObject } from "react";

import {
  readReaderSelection,
  type ReaderSelection,
} from "./reader-selection.js";
import { useReaderEscape } from "./reader-escape.js";
import { useReaderSelection } from "./use-reader-selection.js";
import { useReaderShortcuts } from "./use-reader-shortcuts.js";
import type { ReaderSideTab } from "./reader-side-tab.js";

export function useReaderActions(input: {
  readonly readerRef: RefObject<HTMLElement | null>;
  readonly writeNote: ((selection: ReaderSelection) => void) | undefined;
  readonly askAi: ((selection: ReaderSelection) => void) | undefined;
  readonly sidebarOpen: boolean;
  readonly requestOpen: (tab?: ReaderSideTab) => void;
  readonly requestClose: () => void;
}): {
  readonly selection: ReaderSelection | undefined;
  readonly anchor: { readonly top: number; readonly left: number } | undefined;
  readonly toolbarOpen: boolean;
  readonly canAskAi: boolean;
  readonly runWriteNote: (selection?: ReaderSelection) => void;
  readonly runAskAi: (selection?: ReaderSelection) => void;
} {
  const picked = useReaderSelection(input.readerRef);
  const writeNote = input.writeNote;
  const askAi = input.askAi;
  const requestOpen = input.requestOpen;
  const readerRef = input.readerRef;
  const runWriteNote = useCallback(
    (selection?: ReaderSelection) => {
      if (writeNote === undefined) {
        return;
      }
      const current =
        selection ?? picked.selection ?? readReaderSelection(readerRef.current);
      if (current !== undefined) {
        writeNote(current);
      }
      requestOpen("notes");
    },
    [picked.selection, readerRef, requestOpen, writeNote],
  );
  const runAskAi = useCallback(
    (selection?: ReaderSelection) => {
      if (askAi === undefined) {
        return;
      }
      const current =
        selection ?? picked.selection ?? readReaderSelection(readerRef.current);
      if (current !== undefined) {
        askAi(current);
      }
      requestOpen("qa");
    },
    [askAi, picked.selection, readerRef, requestOpen],
  );
  useReaderShortcuts({
    enabled: true,
    onWriteNote:
      writeNote === undefined
        ? undefined
        : () => {
            runWriteNote();
          },
    onAskAi:
      askAi === undefined
        ? undefined
        : () => {
            runAskAi();
          },
  });
  const toolbarOpen =
    picked.selection !== undefined && picked.anchor !== undefined;
  useReaderEscape({
    toolbarOpen,
    sidebarOpen: input.sidebarOpen,
    dismissToolbar: picked.clear,
    closeSidebar: input.requestClose,
  });
  return {
    selection: picked.selection,
    anchor: picked.anchor,
    toolbarOpen,
    canAskAi: askAi !== undefined,
    runWriteNote,
    runAskAi,
  };
}
