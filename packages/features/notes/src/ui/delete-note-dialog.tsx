import { useEffect, useRef, type ReactElement } from "react";

import { NOTES_CANCEL, NOTES_DELETE, NOTES_DELETE_PROMPT } from "./copy.js";

export function DeleteNoteDialog(props: {
  readonly onCancel: () => void;
  readonly onConfirm: () => void;
}): ReactElement {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const cancelRef = useRef<HTMLButtonElement | null>(null);
  const onCancelRef = useRef(props.onCancel);
  onCancelRef.current = props.onCancel;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog === null) {
      return;
    }
    if (typeof dialog.showModal === "function") {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else {
      dialog.setAttribute("open", "");
    }
    cancelRef.current?.focus();
    const onNativeCancel = (event: Event): void => {
      event.preventDefault();
      onCancelRef.current();
    };
    dialog.addEventListener("cancel", onNativeCancel);
    return () => {
      dialog.removeEventListener("cancel", onNativeCancel);
      if (typeof dialog.close === "function" && dialog.open) {
        dialog.close();
      }
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className="oi-notes-dialog"
      aria-labelledby="oi-notes-delete-title"
      aria-describedby="oi-notes-delete-desc"
      onCancel={(event) => {
        event.preventDefault();
        props.onCancel();
      }}
    >
      <h2 id="oi-notes-delete-title">{NOTES_DELETE}</h2>
      <p id="oi-notes-delete-desc">{NOTES_DELETE_PROMPT}</p>
      <div className="oi-notes-dialog-actions">
        <button ref={cancelRef} type="button" onClick={props.onCancel}>
          {NOTES_CANCEL}
        </button>
        <button type="button" onClick={props.onConfirm}>
          {NOTES_DELETE}
        </button>
      </div>
    </dialog>
  );
}
