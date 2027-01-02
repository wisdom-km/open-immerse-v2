import type { KeyboardEvent, ReactElement, ReactNode } from "react";

import {
  NOTES_TAB_LABEL,
  QA_TAB_LABEL,
  SIDE_TABLIST_LABEL,
  TERMS_TAB_LABEL,
} from "./copy.js";
import { neighborSideTab, type ReaderSideTab } from "./reader-side-tab.js";

const TAB_LABEL: Record<ReaderSideTab, string> = {
  notes: NOTES_TAB_LABEL,
  qa: QA_TAB_LABEL,
  terms: TERMS_TAB_LABEL,
};

export function ReaderSideTabs(props: {
  readonly tabs: readonly ReaderSideTab[];
  readonly current: ReaderSideTab;
  readonly onSelect: (tab: ReaderSideTab) => void;
}): ReactElement | null {
  if (props.tabs.length === 0) {
    return null;
  }
  return (
    <div
      className="oi-reader-side-tabs"
      role="tablist"
      aria-label={SIDE_TABLIST_LABEL}
      onKeyDown={(event) => {
        onTabKey(event, props.tabs, props.current, props.onSelect);
      }}
    >
      {props.tabs.map((tab) => (
        <button
          key={tab}
          type="button"
          role="tab"
          id={tabId(tab)}
          aria-controls={panelId(tab)}
          aria-selected={tab === props.current}
          tabIndex={tab === props.current ? 0 : -1}
          onClick={() => {
            props.onSelect(tab);
          }}
        >
          {TAB_LABEL[tab]}
        </button>
      ))}
    </div>
  );
}

export function ReaderSidePanels(props: {
  readonly tabs: readonly ReaderSideTab[];
  readonly current: ReaderSideTab;
  readonly notes?: ReactNode;
  readonly qa?: ReactNode;
  readonly terms?: ReactNode;
}): ReactElement {
  return (
    <div className="oi-reader-side-body">
      {props.tabs.map((tab) => (
        <div
          key={tab}
          role="tabpanel"
          id={panelId(tab)}
          aria-labelledby={tabId(tab)}
          hidden={tab !== props.current}
        >
          {tab === props.current ? panelContent(tab, props) : null}
        </div>
      ))}
    </div>
  );
}

function panelContent(
  tab: ReaderSideTab,
  props: {
    readonly notes?: ReactNode;
    readonly qa?: ReactNode;
    readonly terms?: ReactNode;
  },
): ReactNode {
  if (tab === "notes") {
    return props.notes;
  }
  if (tab === "qa") {
    return props.qa;
  }
  return props.terms;
}

function onTabKey(
  event: KeyboardEvent<HTMLDivElement>,
  tabs: readonly ReaderSideTab[],
  current: ReaderSideTab,
  onSelect: (tab: ReaderSideTab) => void,
): void {
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") {
    return;
  }
  event.preventDefault();
  const next = neighborSideTab(
    current,
    tabs,
    event.key === "ArrowRight" ? 1 : -1,
  );
  if (next === undefined) {
    return;
  }
  onSelect(next);
  document.getElementById(tabId(next))?.focus();
}

function tabId(tab: ReaderSideTab): string {
  return `oi-reader-side-tab-${tab}`;
}

function panelId(tab: ReaderSideTab): string {
  return `oi-reader-side-panel-${tab}`;
}
