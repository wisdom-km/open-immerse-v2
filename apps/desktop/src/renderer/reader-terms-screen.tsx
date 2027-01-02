import {
  ReaderScreen,
  type ReaderClient,
  type ReaderJumpHandle,
  type ReaderNav,
  type ReaderSelection,
  type ReaderSideHandle,
} from "@oi/feature-reader/ui";
import type { AskPanelProps } from "@oi/feature-qa/ui";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactElement,
} from "react";
import { flushSync } from "react-dom";

import { desktopQaClient } from "./qa-client.js";
import {
  ReaderNotesPane,
  ReaderQaPane,
  ReaderTermsPane,
  writeNoteFromSelection,
} from "./reader-m5-sidebar.js";
import type { ReaderViewSlot } from "./reader-view-report.js";
import { viewNotesEvent, viewQaEvent, viewTermsEvent } from "./shell-events.js";
import { cancelDesktopExtraction, desktopTermsClient } from "./terms-client.js";
import { useTermsDialogGuard } from "./terms-dialog-guard.js";
import { useTermsEscape } from "./terms-escape.js";
import { useTermsFocusRestore } from "./terms-focus-restore.js";

export function ReaderTermsScreen(props: {
  readonly id: string;
  readonly title: string;
  readonly client: ReaderClient;
  readonly settingsOpen: boolean;
  readonly onLeave: () => void;
  readonly onBindLeave: (leave: (() => void) | undefined) => void;
  readonly onBindNav: (nav: ReaderNav | undefined) => void;
  readonly onReportView: (mode: ReaderViewSlot) => void;
  readonly onOpenSettings: () => void;
  readonly onOpenAiSettings: () => void;
  readonly onOpenQaSettings: () => void;
}): ReactElement {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [termsEpoch, setTermsEpoch] = useState(0);
  const [notesEpoch, setNotesEpoch] = useState(0);
  const [cancelError, setCancelError] = useState<string | undefined>(undefined);
  const [qaContext, setQaContext] = useState<AskPanelProps["context"]>({
    kind: "text",
    text: "",
    captions: [],
  });
  const jumpRef = useRef<ReaderJumpHandle | undefined>(undefined);
  const sideRef = useRef<ReaderSideHandle | undefined>(undefined);
  const pendingTab = useRef<"notes" | "qa" | "terms" | undefined>(undefined);
  const termsClient = useMemo(() => desktopTermsClient(), []);
  const qaClient = useMemo(() => desktopQaClient(), []);
  const settingsOpen = props.settingsOpen;
  const wasSettingsOpen = useRef(settingsOpen);
  useTermsDialogGuard();
  useTermsFocusRestore();
  const toggleSidebar = useCallback(() => {
    if (settingsOpen) {
      return;
    }
    setSidebarOpen((open) => !open);
  }, [settingsOpen]);
  const closeSidebar = useCallback(() => {
    setSidebarOpen(false);
  }, []);
  const openTab = useCallback(
    (tab: "notes" | "qa" | "terms") => {
      if (settingsOpen) {
        return;
      }
      if (sidebarOpen) {
        sideRef.current?.open(tab);
        return;
      }
      pendingTab.current = tab;
      setSidebarOpen(true);
    },
    [settingsOpen, sidebarOpen],
  );
  useEffect(() => {
    if (!sidebarOpen) {
      return;
    }
    const tab = pendingTab.current;
    if (tab === undefined) {
      return;
    }
    pendingTab.current = undefined;
    sideRef.current?.open(tab);
  }, [sidebarOpen]);
  useTermsEscape({ settingsOpen, sidebarOpen, closeSidebar });
  useEffect(() => {
    const opened = wasSettingsOpen.current && !settingsOpen;
    wasSettingsOpen.current = settingsOpen;
    if (opened && sidebarOpen) {
      setTermsEpoch((epoch) => epoch + 1);
    }
  }, [settingsOpen, sidebarOpen]);
  const cancelExtraction = useCallback(
    async (jobId: string) => {
      setCancelError(undefined);
      try {
        const result = await cancelDesktopExtraction({
          documentId: props.id,
          jobId,
        });
        if (!result.ok) {
          setCancelError("没有取消抽取");
        }
      } catch {
        setCancelError("没有取消抽取");
      }
    },
    [props.id],
  );
  const bindJump = useCallback((handle: ReaderJumpHandle | undefined) => {
    jumpRef.current = handle;
  }, []);
  const bindSide = useCallback((handle: ReaderSideHandle | undefined) => {
    sideRef.current = handle;
  }, []);
  useEffect(() => {
    const onTerms = (): void => {
      flushSync(() => {
        if (sidebarOpen) {
          closeSidebar();
          return;
        }
        openTab("terms");
      });
    };
    const onNotes = (): void => {
      flushSync(() => {
        openTab("notes");
      });
    };
    const onQa = (): void => {
      flushSync(() => {
        openTab("qa");
      });
    };
    window.addEventListener(viewTermsEvent, onTerms);
    window.addEventListener(viewNotesEvent, onNotes);
    window.addEventListener(viewQaEvent, onQa);
    return () => {
      window.removeEventListener(viewTermsEvent, onTerms);
      window.removeEventListener(viewNotesEvent, onNotes);
      window.removeEventListener(viewQaEvent, onQa);
    };
  }, [closeSidebar, openTab, sidebarOpen]);
  const writeNote = useCallback(
    (selection: ReaderSelection) => {
      void writeNoteFromSelection({
        documentId: props.id,
        text: selection.text,
        ...(selection.page === undefined ? {} : { page: selection.page }),
        ...(selection.sourceBlockId === undefined
          ? {}
          : { sourceBlockId: selection.sourceBlockId }),
      }).then((created) => {
        if (created) {
          setNotesEpoch((epoch) => epoch + 1);
        }
      });
    },
    [props.id],
  );
  const askAi = useCallback((selection: ReaderSelection) => {
    setQaContext({ kind: "text", text: selection.text, captions: [] });
  }, []);
  return (
    <ReaderScreen
      id={props.id}
      title={props.title}
      client={props.client}
      onLeave={props.onLeave}
      onBindLeave={props.onBindLeave}
      onBindNav={props.onBindNav}
      onReportView={props.onReportView}
      onOpenSettings={props.onOpenSettings}
      sidebarOpen={sidebarOpen}
      onToggleSidebar={toggleSidebar}
      onBindJump={bindJump}
      onBindSide={bindSide}
      onWriteNote={writeNote}
      onAskAi={askAi}
      notes={
        <ReaderNotesPane
          documentId={props.id}
          epoch={notesEpoch}
          onJumpToAnchor={(anchor) => {
            jumpRef.current?.jumpToAnchor({
              page: anchor.page,
              blockId: anchor.blockId,
            });
          }}
        />
      }
      qa={
        <ReaderQaPane
          documentId={props.id}
          client={qaClient}
          context={qaContext}
          onJumpToCitation={(citation) => {
            if (citation.status === "located") {
              jumpRef.current?.jumpToAnchor({
                page: citation.page,
                blockId: citation.blockId,
              });
            }
          }}
          onOpenSettings={props.onOpenQaSettings}
        />
      }
      terms={
        <ReaderTermsPane
          documentId={props.id}
          epoch={termsEpoch}
          client={termsClient}
          cancelError={cancelError}
          onJumpToPage={(page) => {
            jumpRef.current?.jumpToPage(page);
          }}
          onOpenAiSettings={props.onOpenAiSettings}
          onClose={closeSidebar}
          onCancelExtraction={cancelExtraction}
        />
      }
    />
  );
}
