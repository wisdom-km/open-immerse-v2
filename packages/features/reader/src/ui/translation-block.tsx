import { MarkdownView } from "@oi/ui-kit";
import { useState, type ReactElement } from "react";

import { COPY_LABEL, WRITE_NOTE_LABEL } from "./copy.js";
import { copyReaderText } from "./reader-clipboard.js";
import type { ReaderSelection } from "./reader-selection.js";
import {
  failureDetail,
  neverSucceededLine,
  previousFailureLine,
} from "./translation-block-copy.js";
import { RETRANSLATE, RETRANSLATING, RETRY } from "./translation-copy.js";
import { asMdDocument } from "./translation-doc.js";
import type { TranslationBlock as BlockView } from "./translation-types.js";

export function TranslationBlock(props: {
  readonly block: BlockView;
  readonly busy: boolean;
  readonly onRetranslate: (sourceBlockId: string) => void;
  readonly onWriteNote?: ((selection: ReaderSelection) => void) | undefined;
}): ReactElement {
  const display = props.block.display;
  const sourceBlockId = props.block.latest.sourceBlockId;
  return (
    <article
      className={blockClass(display)}
      data-display={display}
      data-source-block={sourceBlockId}
      tabIndex={0}
    >
      <BlockBody block={props.block} />
      <FormulaMarks marks={props.block.formulaMarks} />
      <BlockStatus
        block={props.block}
        busy={props.busy}
        onRetranslate={props.onRetranslate}
      />
      {display === "current" || display === "retranslating" ? (
        <BlockActions
          busy={props.busy || display === "retranslating"}
          current={display === "current"}
          text={blockText(props.block)}
          sourceBlockId={sourceBlockId}
          onRetranslate={() => {
            props.onRetranslate(sourceBlockId);
          }}
          onWriteNote={props.onWriteNote}
        />
      ) : null}
    </article>
  );
}

function BlockBody(props: { readonly block: BlockView }): ReactElement {
  const display = props.block.display;
  if (display === "pending") {
    return <PendingSkeleton />;
  }
  const doc = asMdDocument(props.block.doc);
  if (doc !== null) {
    return <MarkdownView value={doc} />;
  }
  return <div className="oi-reader-block-original" />;
}

function PendingSkeleton(): ReactElement {
  return (
    <div className="oi-reader-block-pending" aria-hidden="true">
      <span />
      <span />
      <span />
    </div>
  );
}

function FormulaMarks(props: {
  readonly marks: BlockView["formulaMarks"];
}): ReactElement | null {
  if (props.marks.length === 0) {
    return null;
  }
  return (
    <ul className="oi-reader-formula-marks">
      {props.marks.map((mark) => (
        <li key={mark.fragmentId}>{markLabel(mark.mark)}</li>
      ))}
    </ul>
  );
}

function markLabel(mark: BlockView["formulaMarks"][number]["mark"]): string {
  if (mark === "verified") {
    return "已核验";
  }
  if (mark === "source_checked") {
    return "源码核对";
  }
  return "格式已核对";
}

function BlockStatus(props: {
  readonly block: BlockView;
  readonly busy: boolean;
  readonly onRetranslate: (sourceBlockId: string) => void;
}): ReactElement | null {
  const display = props.block.display;
  const kind = props.block.latest.failureKind;
  const sourceBlockId = props.block.latest.sourceBlockId;
  if (display === "retranslating") {
    return (
      <p className="oi-reader-block-status" role="status">
        {RETRANSLATING}
      </p>
    );
  }
  if (display === "previous_with_failure") {
    return (
      <FailureStatus
        line={previousFailureLine(kind)}
        detail={failureDetail(kind)}
        action={RETRY}
        busy={props.busy}
        onAction={() => {
          props.onRetranslate(sourceBlockId);
        }}
      />
    );
  }
  if (display === "never_succeeded") {
    return (
      <FailureStatus
        line={neverSucceededLine(kind)}
        detail={failureDetail(kind)}
        action={RETRANSLATE}
        busy={props.busy}
        onAction={() => {
          props.onRetranslate(sourceBlockId);
        }}
      />
    );
  }
  return null;
}

function FailureStatus(props: {
  readonly line: string;
  readonly detail: string;
  readonly action: string;
  readonly busy: boolean;
  readonly onAction: () => void;
}): ReactElement {
  const [open, setOpen] = useState(false);
  return (
    <p
      className="oi-reader-block-status"
      role="status"
      onMouseEnter={() => {
        setOpen(true);
      }}
      onMouseLeave={() => {
        setOpen(false);
      }}
      onFocus={() => {
        setOpen(true);
      }}
      onBlur={() => {
        setOpen(false);
      }}
    >
      <span>{props.line}</span>
      <span> · </span>
      <button
        type="button"
        aria-disabled={props.busy ? true : undefined}
        disabled={props.busy}
        onClick={props.onAction}
      >
        {props.action}
      </button>
      {open && props.detail !== "" ? <span>{props.detail}</span> : null}
    </p>
  );
}

function BlockActions(props: {
  readonly busy: boolean;
  readonly current: boolean;
  readonly text: string;
  readonly sourceBlockId: string;
  readonly onRetranslate: () => void;
  readonly onWriteNote?: ((selection: ReaderSelection) => void) | undefined;
}): ReactElement {
  return (
    <p className="oi-reader-block-actions">
      <button
        type="button"
        aria-disabled={props.busy ? true : undefined}
        disabled={props.busy}
        onClick={props.onRetranslate}
      >
        {RETRANSLATE}
      </button>
      {props.current ? (
        <>
          <span> · </span>
          <button
            type="button"
            onClick={() => {
              void copyReaderText(props.text);
            }}
          >
            {COPY_LABEL}
          </button>
        </>
      ) : null}
      {props.current && props.onWriteNote !== undefined ? (
        <>
          <span> · </span>
          <button
            type="button"
            onClick={() => {
              props.onWriteNote?.({
                text: props.text,
                sourceBlockId: props.sourceBlockId,
              });
            }}
          >
            {WRITE_NOTE_LABEL}
          </button>
        </>
      ) : null}
    </p>
  );
}

function blockText(block: BlockView): string {
  const markdown = block.shown?.markdown ?? block.latest.markdown;
  return markdown ?? "";
}

function blockClass(display: BlockView["display"]): string {
  if (display === "previous_with_failure" || display === "never_succeeded") {
    return "oi-reader-block oi-reader-block-warn";
  }
  return "oi-reader-block";
}
