import type { ReactElement, ReactNode } from "react";

import { ReaderSidePanels, ReaderSideTabs } from "./reader-side-tabs.js";
import type { ReaderSideTab } from "./reader-side-tab.js";

export function ReaderSideShell(props: {
  readonly tabs: readonly ReaderSideTab[];
  readonly current: ReaderSideTab | undefined;
  readonly notes?: ReactNode;
  readonly qa?: ReactNode;
  readonly terms?: ReactNode;
  readonly fallback: ReactNode;
  readonly onSelect: (tab: ReaderSideTab) => void;
}): ReactElement {
  if (props.tabs.length === 0 || props.current === undefined) {
    return <div className="oi-reader-side-body">{props.fallback}</div>;
  }
  return (
    <>
      <ReaderSideTabs
        tabs={props.tabs}
        current={props.current}
        onSelect={props.onSelect}
      />
      <ReaderSidePanels
        tabs={props.tabs}
        current={props.current}
        notes={props.notes}
        qa={props.qa}
        terms={props.terms}
      />
    </>
  );
}
