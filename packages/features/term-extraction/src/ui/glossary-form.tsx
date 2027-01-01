import type { ReactElement } from "react";

import { TERMS_NOTE_LABEL, TERMS_TARGET_LABEL } from "./copy.js";

export function GlossaryForm(props: {
  readonly target: string;
  readonly note: string;
  readonly showNote: boolean;
  readonly error: string | undefined;
  readonly submitLabel: string;
  readonly onTarget: (value: string) => void;
  readonly onNote: (value: string) => void;
  readonly onSubmit: () => void;
}): ReactElement {
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        props.onSubmit();
      }}
    >
      <label>
        {TERMS_TARGET_LABEL}
        <input
          value={props.target}
          onChange={(event) => {
            props.onTarget(event.target.value);
          }}
        />
      </label>
      {props.showNote ? (
        <label>
          {TERMS_NOTE_LABEL}
          <input
            value={props.note}
            onChange={(event) => {
              props.onNote(event.target.value);
            }}
          />
        </label>
      ) : null}
      {props.error !== undefined ? <p role="status">{props.error}</p> : null}
      <button type="submit">{props.submitLabel}</button>
    </form>
  );
}
