import { useCallback, useEffect, useMemo, useState } from "react";

import {
  availableSideTabs,
  defaultSideTab,
  resolveSideTab,
  type ReaderSideTab,
} from "./reader-side-tab.js";

export type ReaderSideHandle = {
  readonly open: (tab?: ReaderSideTab) => void;
  readonly close: () => void;
  readonly toggle: () => void;
};

export function useReaderSide(input: {
  readonly documentId: string;
  readonly notes: boolean;
  readonly qa: boolean;
  readonly terms: boolean;
  readonly controlledOpen: boolean | undefined;
  readonly onToggle: (() => void) | undefined;
}): {
  readonly tabs: readonly ReaderSideTab[];
  readonly tab: ReaderSideTab | undefined;
  readonly open: boolean;
  readonly select: (tab: ReaderSideTab) => void;
  readonly requestOpen: (tab?: ReaderSideTab) => void;
  readonly requestClose: () => void;
  readonly requestToggle: () => void;
} {
  const tabs = useMemo(
    () =>
      availableSideTabs({
        notes: input.notes ? true : undefined,
        qa: input.qa ? true : undefined,
        terms: input.terms ? true : undefined,
      }),
    [input.notes, input.qa, input.terms],
  );
  const [memory, setMemory] = useState<{
    readonly documentId: string;
    readonly tab: ReaderSideTab | undefined;
  }>({ documentId: input.documentId, tab: defaultSideTab(tabs) });
  const [internalOpen, setInternalOpen] = useState(false);
  useEffect(() => {
    setMemory({ documentId: input.documentId, tab: defaultSideTab(tabs) });
    setInternalOpen(false);
  }, [input.documentId, tabs]);
  const tab = resolveSideTab(
    memory.documentId === input.documentId ? memory.tab : defaultSideTab(tabs),
    tabs,
  );
  const open =
    input.controlledOpen === undefined ? internalOpen : input.controlledOpen;
  const select = useCallback((next: ReaderSideTab) => {
    setMemory((current) => ({ ...current, tab: next }));
  }, []);
  const controlledOpen = input.controlledOpen;
  const onToggle = input.onToggle;
  const setOpen = useCallback(
    (next: boolean) => {
      if (controlledOpen === undefined) {
        setInternalOpen(next);
        return;
      }
      if (controlledOpen !== next) {
        onToggle?.();
      }
    },
    [controlledOpen, onToggle],
  );
  const requestOpen = useCallback(
    (next?: ReaderSideTab) => {
      const chosen = resolveSideTab(next ?? tab, tabs);
      if (chosen !== undefined) {
        select(chosen);
      }
      setOpen(true);
    },
    [select, setOpen, tab, tabs],
  );
  const requestClose = useCallback(() => {
    setOpen(false);
  }, [setOpen]);
  const requestToggle = useCallback(() => {
    if (open) {
      setOpen(false);
      return;
    }
    requestOpen();
  }, [open, requestOpen, setOpen]);
  return {
    tabs,
    tab,
    open,
    select,
    requestOpen,
    requestClose,
    requestToggle,
  };
}
