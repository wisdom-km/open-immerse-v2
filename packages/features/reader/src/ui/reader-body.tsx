import { useEffect, useState, type ReactElement } from "react";

import { BACK_LABEL, ERROR_TITLE } from "./copy.js";
import { PageColumn } from "./page-column.js";
import type { PdfPaint } from "./reader-client.js";
import type { ReaderSelection } from "./reader-selection.js";
import { TranslationPane } from "./translation-pane.js";
import type { useTranslationSession } from "./use-translation-session.js";
import type { ReaderViewMode } from "./use-view-mode.js";
import { ViewModePanes } from "./view-mode-panes.js";

const SKELETON_MS = 200;

export function ReaderBody(props: {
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
  readonly onWriteNote?: ((selection: ReaderSelection) => void) | undefined;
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
          onWriteNote={props.onWriteNote}
          onOriginal={() => {
            props.onView("original");
          }}
        />
      }
    />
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
