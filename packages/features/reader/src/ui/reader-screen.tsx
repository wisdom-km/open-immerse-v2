import {
  useCallback,
  useLayoutEffect,
  useRef,
  type CSSProperties,
  type ReactElement,
  type ReactNode,
} from "react";

import { clampPage } from "../pure.js";
import type { GoToHandle } from "./go-to-page.js";
import { ReaderBar } from "./reader-bar.js";
import { ReaderBody } from "./reader-body.js";
import type { ReaderClient } from "./reader-client.js";
import { ReaderStage } from "./reader-stage.js";
import {
  navCommands,
  useBoundJump,
  useBoundNav,
  type ReaderJumpHandle,
  type ReaderNav,
} from "./use-bound-nav.js";
import { usePositionHistory } from "./use-position-history.js";
import { useReaderF6 } from "./use-reader-f6.js";
import { useReaderLeave } from "./use-reader-leave.js";
import { useReaderSession } from "./use-reader-session.js";
import { useParseDegrade } from "./use-parse-degrade.js";
import { useTranslationSession } from "./use-translation-session.js";
import { useViewMode, type ReaderViewMode } from "./use-view-mode.js";
import { useZoom } from "./use-zoom.js";
import { selectViewMode } from "./view-mode-panes.js";

const READER_SURFACE = "#EEEBE4";
const readerStyle = {
  "--oi-reader-surface": READER_SURFACE,
} as CSSProperties;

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
  readonly onBindJump?:
    | ((handle: ReaderJumpHandle | undefined) => void)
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
  const jumpToPage = useCallback(
    (page: number) => {
      if (pageCount === undefined) {
        return;
      }
      const target = clampPage(page, pageCount);
      if (target === undefined) {
        return;
      }
      nav.jump(target);
    },
    [nav, pageCount],
  );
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
      jumpToPage,
    ),
  );
  useBoundJump(props.onBindJump, {
    jumpToPage,
    back() {
      nav.back();
    },
  });
  useReaderF6(true);
  const readerRef = useRef<HTMLElement | null>(null);
  const sidebarToggleRef = useRef<HTMLButtonElement | null>(null);
  const sidebarEnabled = props.onToggleSidebar !== undefined;
  const closeSidebar = useCallback(() => {
    if (props.sidebarOpen === true) {
      props.onToggleSidebar?.();
    }
  }, [props.onToggleSidebar, props.sidebarOpen]);
  return (
    <section
      ref={readerRef}
      className="oi-reader"
      style={readerStyle}
      aria-label={props.title}
    >
      <ReaderBar
        title={props.title}
        viewing={viewing}
        pageCount={pageCount}
        lostPlace={session.lostPlace}
        fallbackPage={session.shownPage}
        nav={nav}
        onBindOpen={bindOpen}
        spokenZoom={zoom.spoken}
        progress={translation.progress}
        cancelling={translation.cancelling}
        onCancel={translation.cancel}
        sidebarOpen={props.sidebarOpen}
        onToggleSidebar={props.onToggleSidebar}
        sidebarToggleLabel={props.sidebarToggleLabel}
        sidebarToggleRef={sidebarToggleRef}
      />
      <ReaderStage
        rootRef={readerRef}
        sidebarEnabled={sidebarEnabled}
        sidebarOpen={props.sidebarOpen === true}
        sidebarContent={props.renderSidebar?.() ?? props.sidebarContent}
        onCloseSidebar={closeSidebar}
        toggleRef={sidebarToggleRef}
      >
        <ReaderBody
          mode={view.mode}
          onView={chooseView}
          loading={session.phase.kind === "loading"}
          sentence={reading?.sentence}
          page={session.shownPage}
          pageCount={pageCount}
          columnRef={session.columnRef}
          onScroll={
            view.mode === "translation" ? ignoreScroll : session.onScroll
          }
          onScrollEnd={() => {
            if (view.mode === "translation") {
              return;
            }
            if (session.onScrollEnd()) {
              nav.clearPending();
            }
          }}
          paint={reading?.paint}
          cancel={reading?.cancel}
          boxes={reading?.boxes}
          zoom={zoom.ratio}
          releasePixels={leaving.releasePixels}
          onLeave={leaving.leave}
          degrade={parse.sentence}
          onOpenSettings={props.onOpenSettings}
          translation={translation}
        />
      </ReaderStage>
    </section>
  );
}

function ignoreScroll(): void {
  return undefined;
}
