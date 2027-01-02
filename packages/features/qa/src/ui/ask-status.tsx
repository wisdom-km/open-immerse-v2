import type { ReactElement } from "react";

import {
  QA_BUDGET,
  QA_BUDGET_UNSET,
  QA_CANCELLED,
  QA_COMPLETED,
  QA_CONSENT,
  QA_EGRESS_REFUSED,
  QA_FAILED,
  QA_GO_SETTINGS,
  QA_NOT_CONFIGURED,
} from "./copy.js";

export function AskStatus(props: {
  readonly code: string | undefined;
  readonly announce: string | undefined;
  readonly onOpenSettings?: (() => void) | undefined;
}): ReactElement | null {
  const gate = gateCopy(props.code);
  if (gate !== undefined) {
    return (
      <p className="oi-qa-status" role="status">
        {gate}
        {props.code === "provider_not_configured" &&
        props.onOpenSettings !== undefined ? (
          <>
            {" · "}
            <button type="button" onClick={props.onOpenSettings}>
              {QA_GO_SETTINGS}
            </button>
          </>
        ) : null}
      </p>
    );
  }
  if (props.announce === undefined) {
    return null;
  }
  return (
    <p className="oi-qa-status" role="status">
      {props.announce}
    </p>
  );
}

export function announceFor(status: string | undefined): string | undefined {
  if (status === "completed") {
    return QA_COMPLETED;
  }
  if (status === "cancelled") {
    return QA_CANCELLED;
  }
  if (status === "failed") {
    return QA_FAILED;
  }
  return undefined;
}

function gateCopy(code: string | undefined): string | undefined {
  if (code === "provider_not_configured") {
    return QA_NOT_CONFIGURED;
  }
  if (code === "consent_required") {
    return QA_CONSENT;
  }
  if (code === "egress_refused") {
    return QA_EGRESS_REFUSED;
  }
  if (code === "budget_exhausted") {
    return QA_BUDGET;
  }
  if (code === "budget_cap_unset") {
    return QA_BUDGET_UNSET;
  }
  return undefined;
}
