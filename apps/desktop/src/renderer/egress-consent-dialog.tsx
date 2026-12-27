import { useEffect, useRef, type ReactElement } from "react";

import { trapTab } from "./dialog-focus.js";
import {
  CONSENT_ALLOW_LABEL,
  CONSENT_ANSWER_FAILED,
  CONSENT_DENY_LABEL,
  CONSENT_NO_PDF,
  CONSENT_NO_TRAINING,
  CONSENT_SETTINGS_HINT,
  consentLead,
  consentTitle,
  sendKindCopy,
} from "./settings-copy.js";
import type { EgressConsentRequired } from "./settings-oi.js";

export function EgressConsentDialog(props: {
  readonly payload: EgressConsentRequired;
  readonly error: string;
  readonly busy: boolean;
  readonly onDeny: () => void;
  readonly onAllow: () => void;
  readonly onDismiss: () => void;
}): ReactElement {
  const denyRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const previous = useRef<HTMLElement | null>(null);
  useEffect(() => {
    previous.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    denyRef.current?.focus();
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
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      if (props.busy) {
        return;
      }
      props.onDismiss();
    };
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
    };
  }, [props.busy, props.onDismiss]);
  const title = consentTitle(
    props.payload.providerName,
    props.payload.isAddition,
  );
  return (
    <div className="oi-egress-dialog-backdrop">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="oi-egress-dialog-title"
        aria-describedby="oi-egress-dialog-body"
        className="oi-egress-dialog"
      >
        <h2 id="oi-egress-dialog-title">{title}</h2>
        <div id="oi-egress-dialog-body">
          <p>{consentLead(props.payload.providerName)}</p>
          <p>
            {props.payload.providerName}（{props.payload.vendorId}）
          </p>
          <ul>
            {props.payload.capabilities.map((capability) => (
              <li key={capability.id}>
                {capability.name} —{" "}
                {capability.sends.map((kind) => sendKindCopy(kind)).join("、")}
              </li>
            ))}
          </ul>
          <p>{CONSENT_NO_PDF}</p>
          <p>{CONSENT_NO_TRAINING}</p>
          <p>{CONSENT_SETTINGS_HINT}</p>
        </div>
        {props.error === "" ? null : <p role="alert">{props.error}</p>}
        <div className="oi-settings-dialog-actions">
          <button
            type="button"
            ref={denyRef}
            disabled={props.busy}
            onClick={props.onDeny}
          >
            {CONSENT_DENY_LABEL}
          </button>
          <button
            type="button"
            className="oi-settings-save"
            disabled={props.busy}
            onClick={props.onAllow}
          >
            {CONSENT_ALLOW_LABEL}
          </button>
        </div>
      </div>
    </div>
  );
}

export { CONSENT_ANSWER_FAILED };
