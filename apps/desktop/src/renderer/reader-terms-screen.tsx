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
import { desktopTermsClient } from "./terms-client.js";
import { useTermsDialogGuard } from "./terms-dialog-guard.js";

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
  const jumpRef = useRef<ReaderJumpHandle | undefined>(undefined);
  const termsClient = useMemo(() => desktopTermsClient(), []);
  const settingsOpen = props.settingsOpen;
  useTermsDialogGuard();
  const toggleSidebar = useCallback(() => {
    if (settingsOpen) {
      return;
    }
    setSidebarOpen((open) => !open);
  }, [settingsOpen]);
  const closeSidebar = useCallback(() => {
    setSidebarOpen(false);
  }, []);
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
        <TermsSidebar
          client={termsClient}
          documentId={props.id}
          onJumpToPage={(page) => {
            jumpRef.current?.jumpToPage(page);
          }}
          onOpenAiSettings={props.onOpenAiSettings}
          onClose={closeSidebar}
        />
      )}
    />
  );
}
