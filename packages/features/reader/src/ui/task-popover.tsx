import { useEffect, useRef, type ReactElement } from "react";

import { TASK_CANCEL, TASK_EMPTY, progressLabel } from "./translation-copy.js";
import type { TranslationProgress } from "./translation-types.js";

export function TaskPopover(props: {
  readonly open: boolean;
  readonly progress: TranslationProgress | undefined;
  readonly cancelling: boolean;
  readonly onCancel: () => void;
  readonly onClose: () => void;
}): ReactElement | null {
  const rootRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!props.open) {
      return;
    }
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== "Escape") {
        return;
      }
      if (consentOpen()) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      props.onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
    };
  }, [props.open, props.onClose]);
  useEffect(() => {
    if (props.open) {
      rootRef.current?.focus();
    }
  }, [props.open]);
  if (!props.open) {
    return null;
  }
  return (
    <div
      ref={rootRef}
      className="oi-reader-task-popover"
      role="dialog"
      aria-label="翻译任务"
      tabIndex={-1}
    >
      {props.progress === undefined ? (
        <p>{TASK_EMPTY}</p>
      ) : (
        <p>
          {progressLabel(
            props.progress.step,
            props.progress.done,
            props.progress.total,
          )}
        </p>
      )}
      {props.progress === undefined ? null : (
        <button
          type="button"
          disabled={props.cancelling}
          aria-disabled={props.cancelling ? true : undefined}
          onClick={props.onCancel}
        >
          {TASK_CANCEL}
        </button>
      )}
    </div>
  );
}

function consentOpen(): boolean {
  return document.querySelector(".oi-egress-dialog") !== null;
}
