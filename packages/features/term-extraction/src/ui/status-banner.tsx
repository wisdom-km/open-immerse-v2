import type { ReactElement } from "react";

import type { TermsState } from "@oi/contracts";

import {
  TERMS_BUDGET_MONTH,
  TERMS_CANCEL_EXTRACT,
  TERMS_DECLINED,
  TERMS_EXTRACT,
  TERMS_GO_SETTINGS,
  TERMS_NO_TEXT,
  TERMS_NOT_CONFIGURED,
  TERMS_RETRY,
  budgetPaperCopy,
  extractingCopy,
  failedCopy,
  failureReason,
} from "./copy.js";
import { moneyOrDash, moneyText } from "./display.js";

function budgetText(state: Extract<TermsState, { status: "blocked_budget" }>) {
  const quote = state.quote;
  if (quote.wouldExceed === "monthly") {
    return TERMS_BUDGET_MONTH;
  }
  return budgetPaperCopy(
    moneyText(quote.estCost),
    moneyOrDash(quote.perPaperCap),
  );
}

export function StatusBanner(props: {
  readonly state: TermsState | undefined;
  readonly loadError: string | undefined;
  readonly onExtract: () => void;
  readonly onRetry: () => void;
  readonly onOpenAiSettings: () => void;
  readonly onCancelExtraction: () => void;
}): ReactElement | null {
  if (props.loadError !== undefined) {
    return <p role="status">{props.loadError}</p>;
  }
  const state = props.state;
  if (state === undefined) {
    return null;
  }
  if (state.status === "not_configured") {
    return (
      <p role="status">
        {TERMS_NOT_CONFIGURED} ·{" "}
        <button type="button" onClick={props.onOpenAiSettings}>
          {TERMS_GO_SETTINGS}
        </button>
      </p>
    );
  }
  if (state.status === "declined") {
    return (
      <p role="status">
        {TERMS_DECLINED} ·{" "}
        <button type="button" onClick={props.onExtract}>
          {TERMS_EXTRACT}
        </button>
      </p>
    );
  }
  if (state.status === "blocked_budget") {
    return <p role="status">{budgetText(state)}</p>;
  }
  if (state.status === "extracting") {
    return (
      <p role="status">
        {extractingCopy(state.pagesDone, state.pagesTotal)} ·{" "}
        <button type="button" onClick={props.onCancelExtraction}>
          {TERMS_CANCEL_EXTRACT}
        </button>
      </p>
    );
  }
  if (state.status === "no_text_layer") {
    return <p role="status">{TERMS_NO_TEXT}</p>;
  }
  if (state.status === "failed") {
    return (
      <p role="status">
        {failedCopy(failureReason(state.failureKind))} ·{" "}
        <button type="button" onClick={props.onRetry}>
          {TERMS_RETRY}
        </button>
      </p>
    );
  }
  return null;
}
