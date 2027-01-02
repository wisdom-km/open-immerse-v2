import type { ReactElement } from "react";

import {
  ASK_AI_LABEL,
  COPY_LABEL,
  SELECTION_TOOLBAR_LABEL,
  WRITE_NOTE_LABEL,
} from "./copy.js";
import type { SelectionAnchor } from "./reader-selection.js";

export function SelectionToolbar(props: {
  readonly anchor: SelectionAnchor;
  readonly canWriteNote: boolean;
  readonly canAskAi: boolean;
  readonly canCopy: boolean;
  readonly onWriteNote: () => void;
  readonly onAskAi: () => void;
  readonly onCopy: () => void;
}): ReactElement | null {
  if (!props.canWriteNote && !props.canAskAi && !props.canCopy) {
    return null;
  }
  return (
    <div
      className="oi-reader-selection-toolbar"
      role="toolbar"
      aria-label={SELECTION_TOOLBAR_LABEL}
      data-reader-selection-toolbar=""
      style={{ top: props.anchor.top, left: props.anchor.left }}
    >
      {props.canWriteNote ? (
        <button type="button" onClick={props.onWriteNote}>
          {WRITE_NOTE_LABEL}
        </button>
      ) : null}
      {props.canAskAi ? (
        <button type="button" onClick={props.onAskAi}>
          {ASK_AI_LABEL}
        </button>
      ) : null}
      {props.canCopy ? (
        <button type="button" onClick={props.onCopy}>
          {COPY_LABEL}
        </button>
      ) : null}
    </div>
  );
}
