import {
  ReaderScreen,
  type ReaderClient,
  type ReaderJumpHandle,
  type ReaderNav,
} from "@oi/feature-reader/ui";
import { TermsSidebar } from "@oi/feature-term-extraction/ui";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactElement,
} from "react";
import { flushSync } from "react-dom";

import type { ReaderViewSlot } from "./reader-view-report.js";
import { viewTermsEvent } from "./shell-events.js";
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
}): ReactElement {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [termsEpoch, setTermsEpoch] = useState(0);
  const [cancelError, setCancelError] = useState<string | undefined>(undefined);
  const jumpRef = useRef<ReaderJumpHandle | undefined>(undefined);
  const termsClient = useMemo(() => desktopTermsClient(), []);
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
    [props.id, termsClient],
  );
  const bindJump = useCallback((handle: ReaderJumpHandle | undefined) => {
    jumpRef.current = handle;
  }, []);
  useEffect(() => {
    const onMenu = (): void => {
      flushSync(() => {
        toggleSidebar();
      });
    };
    window.addEventListener(viewTermsEvent, onMenu);
    return () => {
      window.removeEventListener(viewTermsEvent, onMenu);
    };
  }, [toggleSidebar]);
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
      sidebarToggleLabel="术语"
      onBindJump={bindJump}
      renderSidebar={() => (
        <>
          {cancelError === undefined ? null : (
            <p role="status">{cancelError}</p>
          )}
          <TermsSidebar
            key={`${props.id}:${String(termsEpoch)}`}
            client={termsClient}
            documentId={props.id}
            onJumpToPage={(page) => {
              jumpRef.current?.jumpToPage(page);
            }}
            onOpenAiSettings={props.onOpenAiSettings}
            onClose={closeSidebar}
            onCancelExtraction={cancelExtraction}
          />
        </>
      )}
    />
  );
}
