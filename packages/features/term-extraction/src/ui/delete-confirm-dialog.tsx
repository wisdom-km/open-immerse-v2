import { useEffect, useRef, type ReactElement } from "react";

import {
  TERMS_CANCEL,
  TERMS_DELETE_CONFIRM,
  TERMS_DELETE_TITLE,
  deletePrompt,
} from "./copy.js";
import { NativeDialog } from "./native-dialog.js";

export function DeleteConfirmDialog(props: {
  readonly surface: string;
  readonly error: string | undefined;
  readonly onCancel: () => void;
  readonly onConfirm: () => void;
}): ReactElement {
  const cancelRef = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    cancelRef.current?.focus();
  }, []);
  return (
    <NativeDialog labelledBy="oi-terms-delete-title" onCancel={props.onCancel}>
      <h2 id="oi-terms-delete-title">{TERMS_DELETE_TITLE}</h2>
      <p>{deletePrompt(props.surface)}</p>
      {props.error !== undefined ? <p role="status">{props.error}</p> : null}
      <div>
        <button ref={cancelRef} type="button" onClick={props.onCancel}>
          {TERMS_CANCEL}
        </button>
        <button type="button" onClick={props.onConfirm}>
          {TERMS_DELETE_CONFIRM}
        </button>
      </div>
    </NativeDialog>
  );
}
