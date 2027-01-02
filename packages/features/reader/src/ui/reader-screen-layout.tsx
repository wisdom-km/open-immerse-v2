import type { CSSProperties, ReactElement, ReactNode, RefObject } from "react";

import type { GoToHandle } from "./go-to-page.js";
import { ReaderBar } from "./reader-bar.js";
import { ReaderBody } from "./reader-body.js";
import { copyReaderText } from "./reader-clipboard.js";
import { READER_CHROME_CSS } from "./reader-chrome-css.js";
import type { PdfPaint } from "./reader-client.js";
import type { ReaderSelection } from "./reader-selection.js";
import { ReaderStage } from "./reader-stage.js";
import { SelectionToolbar } from "./selection-toolbar.js";
import type { usePositionHistory } from "./use-position-history.js";
import type { useReaderActions } from "./use-reader-actions.js";
import type { useReaderLeave } from "./use-reader-leave.js";
import type { useReaderSession } from "./use-reader-session.js";
import type { useTranslationSession } from "./use-translation-session.js";
import type { ReaderViewMode } from "./use-view-mode.js";

export function ReaderScreenLayout(props: {
  readonly title: string;
  readonly readerRef: RefObject<HTMLElement | null>;
  readonly viewing: boolean;
  readonly pageCount: number | undefined;
  readonly session: ReturnType<typeof useReaderSession>;
  readonly nav: ReturnType<typeof usePositionHistory>;
  readonly bindOpen: (handle: GoToHandle | undefined) => void;
  readonly spokenZoom: string;
  readonly translation: ReturnType<typeof useTranslationSession>;
  readonly sidebarOpen: boolean;
  readonly sidebarEnabled: boolean;
  readonly onToggleSidebar: () => void;
  readonly sidebarToggleLabel?: string | undefined;
  readonly sidebarToggleRef: RefObject<HTMLButtonElement | null>;
  readonly sidebarBody: ReactNode;
  readonly onCloseSidebar: () => void;
  readonly mode: ReaderViewMode;
  readonly onView: (mode: ReaderViewMode) => void;
  readonly loading: boolean;
  readonly sentence: string | undefined;
  readonly page: number | undefined;
  readonly paint: PdfPaint | undefined;
  readonly cancel: ((canvas: HTMLCanvasElement) => void) | undefined;
  readonly boxes: readonly { width: number; height: number }[] | undefined;
  readonly zoom: number;
  readonly leaving: ReturnType<typeof useReaderLeave>;
  readonly degrade: string;
  readonly onOpenSettings?: (() => void) | undefined;
  readonly onWriteNote?: ((selection: ReaderSelection) => void) | undefined;
  readonly actions: ReturnType<typeof useReaderActions>;
}): ReactElement {
  return (
    <section
      ref={props.readerRef}
      className="oi-reader"
      style={readerStyle}
      aria-label={props.title}
    >
      <style>{READER_CHROME_CSS}</style>
      <ReaderBar
        title={props.title}
        viewing={props.viewing}
        pageCount={props.pageCount}
        lostPlace={props.session.lostPlace}
        fallbackPage={props.session.shownPage}
        nav={props.nav}
        onBindOpen={props.bindOpen}
        spokenZoom={props.spokenZoom}
        progress={props.translation.progress}
        cancelling={props.translation.cancelling}
        onCancel={props.translation.cancel}
        sidebarOpen={props.sidebarOpen}
        onToggleSidebar={
          props.sidebarEnabled ? props.onToggleSidebar : undefined
        }
        sidebarToggleLabel={props.sidebarToggleLabel}
        sidebarToggleRef={props.sidebarToggleRef}
      />
      <ReaderStage
        rootRef={props.readerRef}
        sidebarEnabled={props.sidebarEnabled}
        sidebarOpen={props.sidebarOpen}
        sidebarContent={props.sidebarBody}
        onCloseSidebar={props.onCloseSidebar}
        toggleRef={props.sidebarToggleRef}
      >
        <ReaderBody
          mode={props.mode}
          onView={props.onView}
          loading={props.loading}
          sentence={props.sentence}
          page={props.page}
          pageCount={props.pageCount}
          columnRef={props.session.columnRef}
          onScroll={
            props.mode === "translation" ? ignoreScroll : props.session.onScroll
          }
          onScrollEnd={() => {
            endScroll(props.mode, props.session, props.nav);
          }}
          paint={props.paint}
          cancel={props.cancel}
          boxes={props.boxes}
          zoom={props.zoom}
          releasePixels={props.leaving.releasePixels}
          onLeave={props.leaving.leave}
          degrade={props.degrade}
          onOpenSettings={props.onOpenSettings}
          translation={props.translation}
          onWriteNote={props.onWriteNote}
        />
      </ReaderStage>
      {props.actions.toolbarOpen && props.actions.anchor !== undefined ? (
        <SelectionToolbar
          anchor={props.actions.anchor}
          canWriteNote={props.onWriteNote !== undefined}
          canAskAi={props.actions.canAskAi}
          canCopy
          onWriteNote={() => {
            props.actions.runWriteNote();
          }}
          onAskAi={() => {
            props.actions.runAskAi();
          }}
          onCopy={() => {
            void copyReaderText(props.actions.selection?.text ?? "");
          }}
        />
      ) : null}
    </section>
  );
}

const readerStyle = {
  "--oi-reader-surface": "#EEEBE4",
} as CSSProperties;

function ignoreScroll(): void {
  return undefined;
}

function endScroll(
  mode: ReaderViewMode,
  session: ReturnType<typeof useReaderSession>,
  nav: ReturnType<typeof usePositionHistory>,
): void {
  if (mode === "translation") {
    return;
  }
  if (session.onScrollEnd()) {
    nav.clearPending();
  }
}
