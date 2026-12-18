import { useRef, type ReactElement } from "react";

import {
  MORE_ACTIONS_LABEL,
  OVERFLOW_LABEL,
  REVEAL_IN_FOLDER_LABEL,
} from "./markdown-copy.js";

export function MarkdownOverflowMenu(props: {
  readonly onRevealInFolder: () => void;
}): ReactElement {
  const detailsRef = useRef<HTMLDetailsElement>(null);
  return (
    <details ref={detailsRef} className="oi-md-reader-overflow">
      <summary aria-label={MORE_ACTIONS_LABEL} title={MORE_ACTIONS_LABEL}>
        {OVERFLOW_LABEL}
      </summary>
      <button
        type="button"
        onClick={() => {
          props.onRevealInFolder();
          if (detailsRef.current !== null) {
            detailsRef.current.open = false;
          }
        }}
      >
        {REVEAL_IN_FOLDER_LABEL}
      </button>
    </details>
  );
}
