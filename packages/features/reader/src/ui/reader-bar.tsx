import type { ReactElement, RefObject } from "react";

import { LOST_PLACE, TOOLBAR_REGION_LABEL, pageLabel } from "./copy.js";
import { GoToPage, type GoToHandle } from "./go-to-page.js";
import { ReaderSidebarToggle } from "./reader-sidebar-toggle.js";
import { TaskChip } from "./task-chip.js";
import type { usePositionHistory } from "./use-position-history.js";
import type { useTranslationSession } from "./use-translation-session.js";

export function ReaderBar(props: {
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
  readonly sidebarOpen?: boolean | undefined;
  readonly onToggleSidebar?: (() => void) | undefined;
  readonly sidebarToggleLabel?: string | undefined;
  readonly sidebarToggleRef?: RefObject<HTMLButtonElement | null> | undefined;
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
    <header
      className="oi-reader-bar"
      data-reader-region="toolbar"
      aria-label={TOOLBAR_REGION_LABEL}
      tabIndex={-1}
    >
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
      {props.onToggleSidebar === undefined ? null : (
        <ReaderSidebarToggle
          open={props.sidebarOpen === true}
          label={props.sidebarToggleLabel}
          onToggle={props.onToggleSidebar}
          buttonRef={props.sidebarToggleRef}
        />
      )}
      <TaskChip
        progress={props.progress}
        cancelling={props.cancelling}
        onCancel={props.onCancel}
      />
    </header>
  );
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
