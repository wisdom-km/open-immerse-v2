import {
  useCallback,
  useLayoutEffect,
  useRef,
  type ReactElement,
  type ReactNode,
} from "react";

import type { GoToHandle } from "./go-to-page.js";
import type { ReaderClient } from "./reader-client.js";
import type { ReaderSelection } from "./reader-selection.js";
import { ReaderSideShell } from "./reader-side-shell.js";
import { ReaderScreenLayout } from "./reader-screen-layout.js";
import { sidebarEnabledFrom } from "./reader-sidebar-enabled.js";
import { useBindSide } from "./use-bind-side.js";
import {
  navCommands,
  useBoundJump,
  useBoundNav,
  type ReaderJumpHandle,
  type ReaderNav,
} from "./use-bound-nav.js";
import { usePositionHistory } from "./use-position-history.js";
import { useReaderActions } from "./use-reader-actions.js";
import { useReaderF6 } from "./use-reader-f6.js";
import { useReaderJump } from "./use-reader-jump.js";
import { useReaderLeave } from "./use-reader-leave.js";
import { useReaderSession } from "./use-reader-session.js";
import { useParseDegrade } from "./use-parse-degrade.js";
import { useReaderSide, type ReaderSideHandle } from "./use-reader-side.js";
import { useTranslationSession } from "./use-translation-session.js";
import { useViewMode, type ReaderViewMode } from "./use-view-mode.js";
import { useZoom } from "./use-zoom.js";
import { selectViewMode } from "./view-mode-panes.js";

export function ReaderScreen(props: {
  readonly id: string;
  readonly title: string;
  readonly client: ReaderClient;
  readonly onLeave: () => void;
  readonly onBindLeave?:
    | ((leave: (() => void) | undefined) => void)
    | undefined;
  readonly onBindNav?: ((nav: ReaderNav | undefined) => void) | undefined;
  readonly onReportView?: (mode: ReaderViewMode) => void;
  readonly onOpenSettings?: (() => void) | undefined;
  readonly sidebarOpen?: boolean | undefined;
  readonly onToggleSidebar?: (() => void) | undefined;
  readonly sidebarToggleLabel?: string | undefined;
  readonly sidebarContent?: ReactNode;
  readonly renderSidebar?: (() => ReactNode) | undefined;
  readonly notes?: ReactNode;
  readonly qa?: ReactNode;
  readonly terms?: ReactNode;
  readonly onWriteNote?: ((selection: ReaderSelection) => void) | undefined;
  readonly onAskAi?: ((selection: ReaderSelection) => void) | undefined;
  readonly onBindJump?:
    | ((handle: ReaderJumpHandle | undefined) => void)
    | undefined;
  readonly onBindSide?:
    | ((handle: ReaderSideHandle | undefined) => void)
    | undefined;
}): ReactElement {
  const session = useReaderSession(props.client, props.id, props.onLeave);
  const parse = useParseDegrade(props.client);
  const leaving = useReaderLeave(session.leave, props.onBindLeave);
  const view = useViewMode(props.id);
  const translation = useTranslationSession(props.client, props.id, view.mode, {
    ready: parse.ready,
    configured: parse.configured,
  });
  const reportView = props.onReportView;
  const chooseView = useCallback(
    (mode: ReaderViewMode) => {
      selectViewMode(mode, view.select);
      reportView?.(mode);
    },
    [view.select, reportView],
  );
  const modeRef = useRef(view.mode);
  modeRef.current = view.mode;
  useLayoutEffect(() => {
    reportView?.(modeRef.current);
  }, [props.id, reportView]);
  const reading =
    session.phase.kind === "view" ? session.phase.reading : undefined;
  const viewing =
    reading?.paint !== undefined && session.shownPage !== undefined;
  const nav = usePositionHistory(
    props.id,
    viewing ? session.shownPage : undefined,
    session.columnRef,
    reading?.pageCount,
    session.showPage,
  );
  const zoom = useZoom(viewing, props.id, session);
  const openGoTo = useRef<GoToHandle | undefined>(undefined);
  const bindOpen = useCallback((handle: GoToHandle | undefined) => {
    openGoTo.current = handle;
  }, []);
  const pageCount = reading?.pageCount;
  const jump = useReaderJump({
    pageCount,
    jump(page) {
      nav.jump(page);
    },
  });
  useBoundNav(
    props.onBindNav,
    navCommands(
      nav,
      openGoTo,
      zoom.commands,
      {
        viewOriginal() {
          chooseView("original");
        },
        viewContrast() {
          chooseView("contrast");
        },
        viewTranslation() {
          chooseView("translation");
        },
      },
      jump.jumpToPage,
    ),
  );
  useBoundJump(props.onBindJump, {
    jumpToPage: jump.jumpToPage,
    jumpToAnchor: jump.jumpToAnchor,
    back() {
      nav.back();
    },
  });
  useReaderF6(true);
  const readerRef = useRef<HTMLElement | null>(null);
  const sidebarToggleRef = useRef<HTMLButtonElement | null>(null);
  const side = useReaderSide({
    documentId: props.id,
    notes: props.notes !== undefined,
    qa: props.qa !== undefined,
    terms: props.terms !== undefined,
    controlledOpen: props.sidebarOpen,
    onToggle: props.onToggleSidebar,
  });
  const sidebarEnabled = sidebarEnabledFrom(props);
  useBindSide(props.onBindSide, {
    open(tab) {
      side.requestOpen(tab);
    },
    close() {
      side.requestClose();
    },
    toggle() {
      side.requestToggle();
    },
  });
  const actions = useReaderActions({
    readerRef,
    writeNote: props.onWriteNote,
    askAi: props.onAskAi,
    sidebarOpen: side.open && sidebarEnabled,
    requestOpen: side.requestOpen,
    requestClose: side.requestClose,
  });
  return (
    <ReaderScreenLayout
      title={props.title}
      readerRef={readerRef}
      viewing={viewing}
      pageCount={pageCount}
      session={session}
      nav={nav}
      bindOpen={bindOpen}
      spokenZoom={zoom.spoken}
      translation={translation}
      sidebarOpen={side.open}
      sidebarEnabled={sidebarEnabled}
      onToggleSidebar={side.requestToggle}
      sidebarToggleLabel={props.sidebarToggleLabel}
      sidebarToggleRef={sidebarToggleRef}
      sidebarBody={
        <ReaderSideShell
          tabs={side.tabs}
          current={side.tab}
          notes={props.notes}
          qa={props.qa}
          terms={props.terms}
          fallback={props.renderSidebar?.() ?? props.sidebarContent}
          onSelect={side.select}
        />
      }
      onCloseSidebar={side.requestClose}
      mode={view.mode}
      onView={chooseView}
      loading={session.phase.kind === "loading"}
      sentence={reading?.sentence}
      page={session.shownPage}
      paint={reading?.paint}
      cancel={reading?.cancel}
      boxes={reading?.boxes}
      zoom={zoom.ratio}
      leaving={leaving}
      degrade={parse.sentence}
      onOpenSettings={props.onOpenSettings}
      onWriteNote={
        props.onWriteNote === undefined
          ? undefined
          : (selection) => {
              actions.runWriteNote(selection);
            }
      }
      actions={actions}
    />
  );
}
