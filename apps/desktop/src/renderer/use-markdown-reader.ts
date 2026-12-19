import type { MarkdownReaderView } from "@oi/feature-markdown/ui";
import { useCallback, useRef, useState } from "react";

import {
  desktopMarkdownClient,
  type MarkdownOpened,
  type MarkdownSource,
} from "./markdown-client.js";
import {
  importFailureCode,
  isMarkdownImportSuccess,
  markdownErrorView,
  readyMarkdownView,
  type LibraryImportResult,
} from "./markdown-view-model.js";

const client = desktopMarkdownClient();

type Session = {
  readonly fileId: string;
  readonly source: MarkdownSource;
  readonly revision: string;
};

export function useMarkdownReader(onReturned: () => void): {
  readonly open: boolean;
  readonly view: MarkdownReaderView;
  readonly restoreScroll: number | undefined;
  readonly openRecent: (recentId: string) => void;
  readonly onImportResult: (result: LibraryImportResult) => void;
  readonly leave: () => void;
  readonly revealInFolder: () => void;
  readonly openExternal: (url: string) => void;
} {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<MarkdownReaderView>({ kind: "loading" });
  const [restoreScroll, setRestoreScroll] = useState<number | undefined>(
    undefined,
  );
  const sessionRef = useRef<Session | undefined>(undefined);
  const stopEventsRef = useRef<(() => void) | undefined>(undefined);
  const generationRef = useRef(0);
  const openedRef = useRef<MarkdownOpened | undefined>(undefined);

  const stopWatching = useCallback(() => {
    stopEventsRef.current?.();
    stopEventsRef.current = undefined;
  }, []);

  const showOpened = useCallback(
    (opened: MarkdownOpened) => {
      openedRef.current = opened;
      sessionRef.current = {
        fileId: opened.source.fileId,
        source: opened.source,
        revision: opened.doc.revision,
      };
      setRestoreScroll(undefined);
      setView(
        readyMarkdownView(opened, { reloaded: false, fileMissing: false }),
      );
      stopWatching();
      stopEventsRef.current = client.onFileEvent((event) => {
        handleFileEvent(
          event,
          sessionRef,
          openedRef,
          setView,
          setRestoreScroll,
        );
      });
    },
    [stopWatching],
  );

  const openRecent = useCallback(
    (recentId: string) => {
      const issued = beginOpen(generationRef, setOpen, setView);
      void client.openRecent(recentId).then((result) => {
        finishOpen(issued, generationRef, result, showOpened, setOpen, setView);
      });
    },
    [showOpened],
  );

  const onImportResult = useCallback(
    (result: LibraryImportResult) => {
      if (isMarkdownImportSuccess(result)) {
        const issued = beginOpen(generationRef, setOpen, setView);
        void openImported(issued, generationRef, showOpened, setOpen, setView);
        return;
      }
      const code = importFailureCode(result);
      if (code === undefined) {
        return;
      }
      const errorView = markdownErrorView(code);
      if (errorView === undefined) {
        return;
      }
      generationRef.current += 1;
      stopWatching();
      sessionRef.current = undefined;
      openedRef.current = undefined;
      setRestoreScroll(undefined);
      setOpen(true);
      setView(errorView);
    },
    [showOpened, stopWatching],
  );

  const leave = useCallback(() => {
    generationRef.current += 1;
    const fileId = sessionRef.current?.fileId;
    stopWatching();
    sessionRef.current = undefined;
    openedRef.current = undefined;
    setRestoreScroll(undefined);
    setOpen(false);
    setView({ kind: "loading" });
    if (fileId !== undefined) {
      void client.close(fileId);
    }
    onReturned();
  }, [onReturned, stopWatching]);

  const revealInFolder = useCallback(() => {
    const fileId = sessionRef.current?.fileId;
    if (fileId === undefined) {
      return;
    }
    void client.revealInFolder(fileId);
  }, []);

  const openExternal = useCallback((url: string) => {
    void client.openExternal(url);
  }, []);

  return {
    open,
    view,
    restoreScroll,
    openRecent,
    onImportResult,
    leave,
    revealInFolder,
    openExternal,
  };
}

function beginOpen(
  generationRef: { current: number },
  setOpen: (open: boolean) => void,
  setView: (view: MarkdownReaderView) => void,
): number {
  generationRef.current += 1;
  setOpen(true);
  setView({ kind: "loading" });
  return generationRef.current;
}

function finishOpen(
  issued: number,
  generationRef: { current: number },
  result:
    | { readonly ok: true; readonly value: MarkdownOpened }
    | { readonly ok: false; readonly code: string },
  showOpened: (opened: MarkdownOpened) => void,
  setOpen: (open: boolean) => void,
  setView: (view: MarkdownReaderView) => void,
): void {
  if (issued !== generationRef.current) {
    return;
  }
  if (result.ok) {
    showOpened(result.value);
    return;
  }
  const errorView = markdownErrorView(result.code);
  if (errorView === undefined) {
    setOpen(false);
    setView({ kind: "loading" });
    return;
  }
  setView(errorView);
}

async function openImported(
  issued: number,
  generationRef: { current: number },
  showOpened: (opened: MarkdownOpened) => void,
  setOpen: (open: boolean) => void,
  setView: (view: MarkdownReaderView) => void,
): Promise<void> {
  const recent = await client.listRecent();
  if (issued !== generationRef.current) {
    return;
  }
  const first = recent[0];
  if (first === undefined) {
    setOpen(false);
    return;
  }
  const result = await client.openRecent(first.recentId);
  finishOpen(issued, generationRef, result, showOpened, setOpen, setView);
}

function handleFileEvent(
  event: {
    readonly change: "modified" | "deleted" | "renamed";
    readonly fileId: string;
  },
  sessionRef: { current: Session | undefined },
  openedRef: { current: MarkdownOpened | undefined },
  setView: (view: MarkdownReaderView) => void,
  setRestoreScroll: (scroll: number | undefined) => void,
): void {
  const session = sessionRef.current;
  const opened = openedRef.current;
  if (session === undefined || opened === undefined) {
    return;
  }
  if (event.fileId !== session.fileId) {
    return;
  }
  if (event.change === "deleted" || event.change === "renamed") {
    setView(readyMarkdownView(opened, { reloaded: false, fileMissing: true }));
    return;
  }
  const scrollTop = readMainScroll();
  void client.readFile(session.source).then((result) => {
    applyReload(
      result,
      sessionRef,
      openedRef,
      setView,
      setRestoreScroll,
      scrollTop,
    );
  });
}

function applyReload(
  result:
    | { readonly ok: true; readonly value: MarkdownOpened }
    | { readonly ok: false; readonly code: string },
  sessionRef: { current: Session | undefined },
  openedRef: { current: MarkdownOpened | undefined },
  setView: (view: MarkdownReaderView) => void,
  setRestoreScroll: (scroll: number | undefined) => void,
  scrollTop: number,
): void {
  const session = sessionRef.current;
  if (!result.ok || session === undefined) {
    return;
  }
  if (result.value.doc.revision === session.revision) {
    return;
  }
  openedRef.current = result.value;
  sessionRef.current = {
    fileId: result.value.source.fileId,
    source: result.value.source,
    revision: result.value.doc.revision,
  };
  setRestoreScroll(scrollTop);
  setView(
    readyMarkdownView(result.value, { reloaded: true, fileMissing: false }),
  );
}

function readMainScroll(): number {
  const main = document.querySelector(".oi-md-reader-main");
  if (main instanceof HTMLElement) {
    return main.scrollTop;
  }
  return 0;
}
