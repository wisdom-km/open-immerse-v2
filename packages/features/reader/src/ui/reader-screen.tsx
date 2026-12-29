import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactElement,
} from "react";

import { BACK_LABEL, ERROR_TITLE, LOST_PLACE, pageLabel } from "./copy.js";
import { GoToPage, type GoToHandle } from "./go-to-page.js";
import { PageColumn } from "./page-column.js";
import type { PdfPaint, ReaderClient } from "./reader-client.js";
import { navCommands, useBoundNav, type ReaderNav } from "./use-bound-nav.js";
import { usePositionHistory } from "./use-position-history.js";
import { useReaderLeave } from "./use-reader-leave.js";
import { useReaderSession } from "./use-reader-session.js";
import { TaskChip } from "./task-chip.js";
import { TranslationPane } from "./translation-pane.js";
import { useParseDegrade } from "./use-parse-degrade.js";
import { useTranslationSession } from "./use-translation-session.js";
import { useViewMode, type ReaderViewMode } from "./use-view-mode.js";
import { useZoom } from "./use-zoom.js";
import { selectViewMode, ViewModePanes } from "./view-mode-panes.js";

const SKELETON_MS = 200;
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
}): ReactElement {
  const session = useReaderSession(props.client, props.id, props.onLeave);
  const parse = useParseDegrade(props.client);
  const degrade = parse.sentence;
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
  useBoundNav(
    props.onBindNav,
    navCommands(nav, openGoTo, zoom.commands, {
      viewOriginal() {
        chooseView("original");
      },
      viewContrast() {
        chooseView("contrast");
      },
      viewTranslation() {
        chooseView("translation");
      },
    }),
  );
  return (
    <section className="oi-reader" style={readerStyle} aria-label={props.title}>
      <ReaderBar
        title={props.title}
        viewing={viewing}
        pageCount={reading?.pageCount}
        lostPlace={session.lostPlace}
        fallbackPage={session.shownPage}
        nav={nav}
        onBindOpen={bindOpen}
        spokenZoom={zoom.spoken}
        progress={translation.progress}
        cancelling={translation.cancelling}
        onCancel={translation.cancel}
      />
      <ReaderBody
        mode={view.mode}
        onView={chooseView}
        loading={session.phase.kind === "loading"}
        sentence={reading?.sentence}
        page={session.shownPage}
        pageCount={reading?.pageCount}
        columnRef={session.columnRef}
        onScroll={view.mode === "translation" ? ignoreScroll : session.onScroll}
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
        degrade={degrade}
        onOpenSettings={props.onOpenSettings}
        translation={translation}
      />
    </section>
  );
}

function ReaderBar(props: {
  readonly title: string;
  readonly viewing: boolean;
  readonly pageCount: number | undefined;
  readonly lostPlace: boolean;
  readonly fallbackPage: number | undefined;
  readonly nav: ReturnType<typeof usePositionHistory>;
  readonly onBindOpen: (handle: GoToHandle | undefined) => void;
  readonly spokenZoom: string;
  readonly progress: ReturnType<typeof useTranslationSession>["progress"];
  readonly cancelling: boolean;
  readonly onCancel: () => void;
}): ReactElement {
  const page =
    props.viewing &&
    props.nav.shown !== undefined &&
    props.pageCount !== undefined ? (
      <GoToPage
        page={props.nav.shown}
        pageCount={props.pageCount}
        onJump={(target) => {
          props.nav.jump(target);
        }}
        onBindOpen={props.onBindOpen}
      />
    ) : (
      <PageMark page={props.fallbackPage} pageCount={props.pageCount} />
    );
  return (
    <header className="oi-reader-bar">
      <h1>{props.title}</h1>
      {page}
      <p className="oi-reader-live" role="status">
        {props.nav.spoken}
      </p>
      <p className="oi-reader-zoom" role="status">
        {props.viewing ? props.spokenZoom : ""}
      </p>
      {props.lostPlace ? (
        <p className="oi-reader-status" role="status">
          {LOST_PLACE}
        </p>
      ) : null}
      <span className="oi-reader-gap" />
      <TaskChip
        progress={props.progress}
        cancelling={props.cancelling}
        onCancel={props.onCancel}
      />
    </header>
  );
}

function ReaderBody(props: {
  readonly mode: ReaderViewMode;
  readonly onView: (mode: ReaderViewMode) => void;
  readonly loading: boolean;
  readonly sentence: string | undefined;
  readonly page: number | undefined;
  readonly pageCount: number | undefined;
  readonly columnRef: { readonly current: HTMLDivElement | null };
  readonly onScroll: () => void;
  readonly onScrollEnd: () => void;
  readonly paint: PdfPaint | undefined;
  readonly zoom: number;
  readonly cancel: ((canvas: HTMLCanvasElement) => void) | undefined;
  readonly boxes: readonly { width: number; height: number }[] | undefined;
  readonly releasePixels: { current: boolean };
  readonly onLeave: () => void;
  readonly degrade: string;
  readonly onOpenSettings?: (() => void) | undefined;
  readonly translation: ReturnType<typeof useTranslationSession>;
}): ReactElement {
  if (props.loading) {
    return <LoadingPane />;
  }
  if (
    props.sentence !== undefined ||
    props.page === undefined ||
    props.pageCount === undefined
  ) {
    return <ErrorPane sentence={props.sentence} onLeave={props.onLeave} />;
  }
  return (
    <ViewModePanes
      mode={props.mode}
      column={
        <PageColumn
          page={props.page}
          pageCount={props.pageCount}
          columnRef={props.columnRef}
          onScroll={props.onScroll}
          onScrollEnd={props.onScrollEnd}
          paint={props.paint}
          cancel={props.cancel}
          boxes={props.boxes}
          zoom={props.zoom}
          releasePixels={props.releasePixels}
        />
      }
      empty={
        <TranslationPane
          session={props.translation}
          degrade={props.degrade}
          onOpenSettings={props.onOpenSettings}
          onOriginal={() => {
            props.onView("original");
          }}
        />
      }
    />
  );
}

function ignoreScroll(): void {
  return undefined;
}

function PageMark(props: {
  readonly page: number | undefined;
  readonly pageCount: number | undefined;
}): ReactElement | null {
  if (props.page === undefined || props.pageCount === undefined) {
    return null;
  }
  return (
    <p className="oi-reader-pages">{pageLabel(props.page, props.pageCount)}</p>
  );
}

function LoadingPane(): ReactElement {
  const visible = useDelayed(SKELETON_MS);
  return visible ? <div className="oi-reader-skeleton" /> : <div />;
}

function useDelayed(delayMs: number): boolean {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => {
      setVisible(true);
    }, delayMs);
    return () => {
      clearTimeout(timer);
    };
  }, [delayMs]);
  return visible;
}

function ErrorPane(props: {
  readonly sentence: string | undefined;
  readonly onLeave: () => void;
}): ReactElement {
  return (
    <div className="oi-reader-error">
      <h2>{ERROR_TITLE}</h2>
      <p>{props.sentence}</p>
      <button type="button" onClick={props.onLeave}>
        {BACK_LABEL}
      </button>
    </div>
  );
}
