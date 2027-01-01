import type { ReactElement, RefObject } from "react";

import type { DocTerm } from "@oi/contracts";

import {
  TERMS_EMPTY,
  TERMS_FILTER_LABEL,
  TERMS_SCOPE_ALL,
  TERMS_SCOPE_IN,
  TERMS_SCOPE_OUT,
  TERMS_SORT_ALPHA,
  TERMS_SORT_FIRST,
  TERMS_SORT_FREQUENCY,
  TERMS_SORT_LABEL,
} from "./copy.js";
import type { GlossaryScopeFilter } from "./display.js";
import { TermsRow } from "./terms-row.js";

export type TermSortChoice = "frequency" | "first" | "alpha";

export function TermsList(props: {
  readonly terms: readonly DocTerm[];
  readonly query: string;
  readonly scope: GlossaryScopeFilter;
  readonly sort: TermSortChoice;
  readonly selectedId: string | undefined;
  readonly filterRef: RefObject<HTMLInputElement | null>;
  readonly onQuery: (value: string) => void;
  readonly onScope: (value: GlossaryScopeFilter) => void;
  readonly onSort: (value: TermSortChoice) => void;
  readonly onOpen: (termId: string) => void;
}): ReactElement {
  return (
    <div>
      <label>
        {TERMS_FILTER_LABEL}
        <input
          ref={props.filterRef}
          type="search"
          value={props.query}
          onChange={(event) => {
            props.onQuery(event.target.value);
          }}
        />
      </label>
      <div role="group" aria-label="入表筛选">
        <ScopeButton
          label={TERMS_SCOPE_ALL}
          pressed={props.scope === "all"}
          onClick={() => {
            props.onScope("all");
          }}
        />
        <ScopeButton
          label={TERMS_SCOPE_OUT}
          pressed={props.scope === "out"}
          onClick={() => {
            props.onScope("out");
          }}
        />
        <ScopeButton
          label={TERMS_SCOPE_IN}
          pressed={props.scope === "in"}
          onClick={() => {
            props.onScope("in");
          }}
        />
      </div>
      <label>
        {TERMS_SORT_LABEL}
        <select
          value={props.sort}
          onChange={(event) => {
            const value = event.target.value;
            if (
              value === "frequency" ||
              value === "first" ||
              value === "alpha"
            ) {
              props.onSort(value);
            }
          }}
        >
          <option value="frequency">{TERMS_SORT_FREQUENCY}</option>
          <option value="first">{TERMS_SORT_FIRST}</option>
          <option value="alpha">{TERMS_SORT_ALPHA}</option>
        </select>
      </label>
      {props.terms.length === 0 ? (
        <p>{TERMS_EMPTY}</p>
      ) : (
        <ul data-terms-list="" tabIndex={0} aria-label="术语列表">
          {props.terms.map((term) => (
            <TermsRow
              key={term.termId}
              term={term}
              selected={term.termId === props.selectedId}
              onOpen={() => {
                props.onOpen(term.termId);
              }}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function ScopeButton(props: {
  readonly label: string;
  readonly pressed: boolean;
  readonly onClick: () => void;
}): ReactElement {
  return (
    <button type="button" aria-pressed={props.pressed} onClick={props.onClick}>
      {props.label}
    </button>
  );
}
