import type { ReactElement } from "react";

import { EditorSlot } from "./editor-slot.js";
import { BACK_LABEL, OUTLINE_LABEL, READONLY_MARK } from "./markdown-copy.js";
import { MarkdownOverflowMenu } from "./markdown-overflow-menu.js";

export function MarkdownTopBar(props: {
  readonly fileName: string;
  readonly outlineOpen: boolean;
  readonly onBack: () => void;
  readonly onToggleOutline: () => void;
  readonly onRevealInFolder: () => void;
}): ReactElement {
  return (
    <header className="oi-md-reader-bar">
      <button type="button" onClick={props.onBack}>
        {BACK_LABEL}
      </button>
      <h1 className="oi-md-reader-name">{props.fileName}</h1>
      <span className="oi-md-reader-readonly">{READONLY_MARK}</span>
      <button
        type="button"
        aria-pressed={props.outlineOpen}
        onClick={props.onToggleOutline}
      >
        {OUTLINE_LABEL}
      </button>
      <MarkdownOverflowMenu onRevealInFolder={props.onRevealInFolder} />
      <EditorSlot />
    </header>
  );
}
