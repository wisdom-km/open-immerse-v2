import { useEffect, useRef, type ReactElement } from "react";

import type { TermExtractionQuote } from "@oi/contracts";

import {
  TERMS_CANCEL,
  TERMS_CONSENT_ALWAYS,
  TERMS_CONSENT_ONCE,
  TERMS_CONSENT_TITLE,
  TERMS_COST,
  TERMS_ESTIMATE,
  TERMS_MODEL,
  TERMS_MONTH_LEFT,
  TERMS_NO_PDF,
  TERMS_PAPER_CAP,
  TERMS_REQUESTS,
  TERMS_SENDS,
  TERMS_TOKENS,
  TERMS_VENDOR,
} from "./copy.js";
import { moneyOrDash, moneyText } from "./display.js";
import { NativeDialog } from "./native-dialog.js";

export function ConsentDialog(props: {
  readonly quote: TermExtractionQuote;
  readonly onCancel: () => void;
  readonly onOnce: () => void;
  readonly onAlways: () => void;
}): ReactElement {
  const cancelRef = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    cancelRef.current?.focus();
  }, []);
  const quote = props.quote;
  return (
    <NativeDialog labelledBy="oi-terms-consent-title" onCancel={props.onCancel}>
      <h2 id="oi-terms-consent-title">{TERMS_CONSENT_TITLE}</h2>
      <p>
        {TERMS_VENDOR} {quote.vendorId} · {TERMS_MODEL} {quote.model}
      </p>
      <p>
        {TERMS_SENDS}，{TERMS_NO_PDF}
      </p>
      <p>
        {TERMS_ESTIMATE}：{TERMS_REQUESTS} {String(quote.estRequests)}，
        {TERMS_TOKENS} {String(quote.estTokens)}，{TERMS_COST}{" "}
        {moneyText(quote.estCost)}
      </p>
      <p>
        {TERMS_PAPER_CAP} {moneyOrDash(quote.perPaperCap)}，{TERMS_MONTH_LEFT}{" "}
        {moneyOrDash(quote.monthRemaining)}
      </p>
      <div>
        <button ref={cancelRef} type="button" onClick={props.onCancel}>
          {TERMS_CANCEL}
        </button>
        <button type="button" onClick={props.onAlways}>
          {TERMS_CONSENT_ALWAYS}
        </button>
        <button
          type="button"
          className="oi-terms-primary"
          data-primary="true"
          style={{
            background: "var(--oi-accent, #2A6670)",
            color: "var(--oi-on-accent, #FFFFFF)",
            fontWeight: 600,
          }}
          onClick={props.onOnce}
        >
          {TERMS_CONSENT_ONCE}
        </button>
      </div>
    </NativeDialog>
  );
}
