import type { QaAskRequest } from "@oi/contracts";
import type { ReactElement } from "react";

import { QA_QUOTE_LABEL } from "./copy.js";
import { selectedQuoteText } from "./quote-from-context.js";

export function AskQuote(props: {
  readonly context: QaAskRequest["context"];
}): ReactElement | null {
  const text = selectedQuoteText(props.context);
  if (text === undefined) {
    return null;
  }
  return (
    <blockquote className="oi-qa-quote">
      <p>
        <span className="oi-qa-quote-label">{QA_QUOTE_LABEL}</span>
        {text}
      </p>
    </blockquote>
  );
}
