import type { ReactElement } from "react";

import { OVERFLOW_LABEL, REVEAL_IN_FOLDER_LABEL } from "./markdown-copy.js";

export function MarkdownOverflowMenu(props: {
  readonly onRevealInFolder: () => void;
}): ReactElement {
  return (
    <details className="oi-md-reader-overflow">
      <summary>{OVERFLOW_LABEL}</summary>
      <button type="button" onClick={props.onRevealInFolder}>
        {REVEAL_IN_FOLDER_LABEL}
      </button>
    </details>
  );
}
