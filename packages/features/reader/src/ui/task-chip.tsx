import { useCallback, useRef, useState, type ReactElement } from "react";

import { TaskPopover } from "./task-popover.js";
import { progressLabel } from "./translation-copy.js";
import type { TranslationProgress } from "./translation-types.js";

export function TaskChip(props: {
  readonly progress: TranslationProgress | undefined;
  readonly cancelling: boolean;
  readonly onCancel: () => void;
}): ReactElement | null {
  const [open, setOpen] = useState(false);
  const chipRef = useRef<HTMLButtonElement | null>(null);
  const close = useCallback(() => {
    setOpen(false);
    chipRef.current?.focus();
  }, []);
  if (props.progress === undefined) {
    return null;
  }
  const label = progressLabel(
    props.progress.step,
    props.progress.done,
    props.progress.total,
    props.progress.unit,
  );
  return (
    <div className="oi-reader-task">
      <button
        ref={chipRef}
        type="button"
        className="oi-reader-task-chip"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => {
          setOpen((current) => !current);
        }}
      >
        {label}
      </button>
      <TaskPopover
        open={open}
        progress={props.progress}
        cancelling={props.cancelling}
        onCancel={props.onCancel}
        onClose={close}
      />
    </div>
  );
}
