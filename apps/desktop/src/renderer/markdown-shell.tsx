import {
  MarkdownReaderScreen,
  type MarkdownReaderView,
} from "@oi/feature-markdown/ui";
import { useEffect, useLayoutEffect, type ReactElement } from "react";

export function MarkdownShell(props: {
  readonly view: MarkdownReaderView;
  readonly settingsOpen: boolean;
  readonly restoreScroll: number | undefined;
  readonly onBack: () => void;
  readonly onRevealInFolder: () => void;
  readonly onOpenExternal: (url: string) => void;
  readonly onBindLeave: (leave: (() => void) | undefined) => void;
}): ReactElement {
  const { onBack, onBindLeave, restoreScroll, view } = props;
  useEffect(() => {
    onBindLeave(onBack);
    return () => {
      onBindLeave(undefined);
    };
  }, [onBack, onBindLeave]);
  useLayoutEffect(() => {
    restoreMainScroll(restoreScroll);
  }, [restoreScroll, view]);
  return (
    <div
      className="oi-md-shell"
      hidden={props.settingsOpen ? true : undefined}
      inert={props.settingsOpen ? true : undefined}
    >
      <MarkdownReaderScreen
        view={view}
        onBack={onBack}
        onRevealInFolder={props.onRevealInFolder}
        onOpenExternal={props.onOpenExternal}
      />
    </div>
  );
}

function restoreMainScroll(scrollTop: number | undefined): void {
  if (scrollTop === undefined) {
    return;
  }
  const main = document.querySelector(".oi-md-reader-main");
  if (main instanceof HTMLElement) {
    main.scrollTop = scrollTop;
  }
}
