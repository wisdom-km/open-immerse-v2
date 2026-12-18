import type { MdBlock } from "@oi/contracts";
import { MarkdownView } from "@oi/ui-kit";
import type { MouseEvent, ReactElement } from "react";

import { EditorSlot } from "./editor-slot.js";
import { MarkdownEmpty } from "./markdown-status.js";

export function MarkdownBody(props: {
  readonly blocks: readonly MdBlock[];
  readonly empty: boolean;
  readonly onLink: (destination: string) => void;
  readonly onCaptureTrigger: (target: EventTarget | null) => void;
}): ReactElement {
  return (
    <div
      className="oi-md-reader-main"
      onClickCapture={(event: MouseEvent<HTMLDivElement>) => {
        props.onCaptureTrigger(event.target);
      }}
    >
      <div className="oi-md-reader-column">
        {props.empty ? (
          <MarkdownEmpty />
        ) : (
          <MarkdownView value={props.blocks} onLink={props.onLink} />
        )}
        <EditorSlot />
      </div>
    </div>
  );
}
