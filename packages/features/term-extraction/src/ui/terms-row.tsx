import type { ReactElement } from "react";

import type { DocTerm } from "@oi/contracts";

import { TERMS_IN_GLOSSARY, countCopy, firstPageCopy } from "./copy.js";
import { translationLabel } from "./display.js";

export function TermsRow(props: {
  readonly term: DocTerm;
  readonly selected: boolean;
  readonly onOpen: () => void;
}): ReactElement {
  const term = props.term;
  return (
    <li>
      <button
        type="button"
        data-term-id={term.termId}
        aria-current={props.selected ? "true" : undefined}
        onClick={props.onOpen}
      >
        <span>{term.surface}</span>
        {term.inGlossary ? <span> {TERMS_IN_GLOSSARY}</span> : null}
        <span>
          {" "}
          {translationLabel(term)} · {firstPageCopy(term.firstOccurrence.page)}{" "}
          · {countCopy(term.occurrences)}
        </span>
      </button>
    </li>
  );
}
