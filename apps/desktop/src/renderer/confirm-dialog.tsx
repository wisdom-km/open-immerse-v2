import { useEffect, useRef, type ReactElement } from "react";

import { trapTab } from "./dialog-focus.js";

export function ConfirmDialog(props: {
  readonly title: string;
  readonly body: string;
  readonly safeLabel: string;
  readonly dangerLabel: string;
  readonly onSafe: () => void;
  readonly onDanger: () => void;
  readonly onDismiss: () => void;
}): ReactElement {
  const safeRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const previous = useRef<HTMLElement | null>(null);
  useEffect(() => {
    previous.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    safeRef.current?.focus();
    return () => {
      previous.current?.focus();
    };
  }, []);
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      const root = dialogRef.current;
      if (root !== null) {
        trapTab(root, event);
      }
      if (event.key !== "Escape") {
        return;
      }
      if (document.querySelector(".oi-egress-dialog") !== null) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      props.onDismiss();
    };
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
    };
  }, [props.onDismiss]);
  return (
    <div className="oi-settings-dialog-backdrop" onMouseDown={props.onDismiss}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="oi-settings-dialog-title"
        className="oi-settings-dialog"
        onMouseDown={(event) => {
          event.stopPropagation();
        }}
      >
        <h2 id="oi-settings-dialog-title">{props.title}</h2>
        <p>{props.body}</p>
        <div className="oi-settings-dialog-actions">
          <button type="button" ref={safeRef} onClick={props.onSafe}>
            {props.safeLabel}
          </button>
          <button
            type="button"
            className="oi-settings-danger"
            onClick={props.onDanger}
          >
            {props.dangerLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
