import { useEffect, useId, useRef, type ReactElement } from "react";

import {
  CANCEL_LABEL,
  EXTERNAL_LINK_DIALOG_LABEL,
  OPEN_IN_BROWSER_LABEL,
} from "./markdown-copy.js";

export function ExternalLinkDialog(props: {
  readonly url: string;
  readonly onCancel: () => void;
  readonly onConfirm: () => void;
}): ReactElement {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const urlId = useId();
  const onCancelRef = useRef(props.onCancel);
  onCancelRef.current = props.onCancel;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog === null) {
      return;
    }
    if (!dialog.open) {
      dialog.showModal();
    }
    cancelRef.current?.focus();
    const onNativeCancel = (event: Event): void => {
      event.preventDefault();
      onCancelRef.current();
    };
    dialog.addEventListener("cancel", onNativeCancel);
    return () => {
      dialog.removeEventListener("cancel", onNativeCancel);
      if (dialog.open) {
        dialog.close();
      }
    };
  }, [props.url]);

  return (
    <dialog
      ref={dialogRef}
      className="oi-md-reader-dialog"
      aria-label={EXTERNAL_LINK_DIALOG_LABEL}
      aria-describedby={urlId}
      onCancel={(event) => {
        event.preventDefault();
        props.onCancel();
      }}
    >
      <p id={urlId} className="oi-md-reader-dialog-url">
        {urlText(props.url)}
      </p>
      <div className="oi-md-reader-dialog-actions">
        <button ref={cancelRef} type="button" onClick={props.onCancel}>
          {CANCEL_LABEL}
        </button>
        <button type="button" onClick={props.onConfirm}>
          {OPEN_IN_BROWSER_LABEL}
        </button>
      </div>
    </dialog>
  );
}

function urlText(url: string): ReactElement {
  const parts = splitHost(url);
  if (parts === undefined) {
    return <>{url}</>;
  }
  return (
    <>
      {parts.prefix}
      <strong>{parts.host}</strong>
      {parts.suffix}
    </>
  );
}

function splitHost(
  url: string,
): { prefix: string; host: string; suffix: string } | undefined {
  try {
    const parsed = new URL(url);
    const host = parsed.host;
    if (host === "") {
      return undefined;
    }
    const at = url.indexOf(host);
    if (at < 0) {
      return undefined;
    }
    return {
      prefix: url.slice(0, at),
      host,
      suffix: url.slice(at + host.length),
    };
  } catch {
    return undefined;
  }
}
