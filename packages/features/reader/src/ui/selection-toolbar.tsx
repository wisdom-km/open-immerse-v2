import { useLayoutEffect, useRef, useState, type ReactElement } from "react";

import {
  ASK_AI_LABEL,
  COPY_LABEL,
  SELECTION_TOOLBAR_LABEL,
  WRITE_NOTE_LABEL,
} from "./copy.js";
import {
  clampSelectionAnchor,
  type SelectionAnchor,
} from "./reader-selection.js";

export function SelectionToolbar(props: {
  readonly anchor: SelectionAnchor;
  readonly canWriteNote: boolean;
  readonly canAskAi: boolean;
  readonly canCopy: boolean;
  readonly onWriteNote: () => void;
  readonly onAskAi: () => void;
  readonly onCopy: () => void;
}): ReactElement | null {
  const toolbarRef = useRef<HTMLDivElement | null>(null);
  const [place, setPlace] = useState(props.anchor);
  useLayoutEffect(() => {
    const node = toolbarRef.current;
    const rect = node?.getBoundingClientRect();
    setPlace(
      clampSelectionAnchor(props.anchor, undefined, {
        width: rect?.width || 220,
        height: rect?.height || 40,
      }),
    );
  }, [props.anchor]);
  if (!props.canWriteNote && !props.canAskAi && !props.canCopy) {
    return null;
  }
  return (
    <div
      ref={toolbarRef}
      className="oi-reader-selection-toolbar"
      role="toolbar"
      aria-label={SELECTION_TOOLBAR_LABEL}
      data-reader-selection-toolbar=""
      style={{ top: place.top, left: place.left }}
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
