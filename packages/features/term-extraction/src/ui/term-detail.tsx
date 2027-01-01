import type { ReactElement, RefObject } from "react";

import type { DocTerm } from "@oi/contracts";

import {
  TERMS_ADD,
  TERMS_BACK,
  TERMS_CONFLICT_PREFIX,
  TERMS_DELETE,
  TERMS_EDIT_TARGET,
  TERMS_IN_GLOSSARY,
  TERMS_JUMP,
  TERMS_RETRANSLATE,
  TERMS_SAVE,
  countCopy,
  firstPageCopy,
} from "./copy.js";
import { translationLabel } from "./display.js";
import { GlossaryForm } from "./glossary-form.js";

export function TermDetail(props: {
  readonly term: DocTerm;
  readonly adding: boolean;
  readonly editingExisting: boolean;
  readonly target: string;
  readonly note: string;
  readonly formError: string | undefined;
  readonly conflictTarget: string | undefined;
  readonly retranslate: boolean;
  readonly backRef: RefObject<HTMLButtonElement | null>;
  readonly deleteRef: RefObject<HTMLButtonElement | null>;
  readonly onBack: () => void;
  readonly onJump: () => void;
  readonly onStartAdd: () => void;
  readonly onEditConflict: () => void;
  readonly onTarget: (value: string) => void;
  readonly onNote: (value: string) => void;
  readonly onSave: () => void;
  readonly onAskDelete: () => void;
}): ReactElement {
  const term = props.term;
  const inGlossary = term.inGlossary || props.editingExisting;
  const showForm = props.adding || inGlossary;
  return (
    <div>
      <button ref={props.backRef} type="button" onClick={props.onBack}>
        {TERMS_BACK}
      </button>
      <h3>{term.surface}</h3>
      <p>{translationLabel(term)}</p>
      {term.inGlossary ? <p>{TERMS_IN_GLOSSARY}</p> : null}
      <p>
        {firstPageCopy(term.firstOccurrence.page)} ·{" "}
        {countCopy(term.occurrences)}
      </p>
      {term.definition !== undefined ? <p>{term.definition.text}</p> : null}
      <button type="button" onClick={props.onJump}>
        {TERMS_JUMP}
      </button>
      {inGlossary || props.adding ? null : (
        <button type="button" onClick={props.onStartAdd}>
          {TERMS_ADD}
        </button>
      )}
      {showForm ? (
        <GlossaryForm
          target={props.target}
          note={props.note}
          showNote={inGlossary}
          error={props.formError}
          submitLabel={inGlossary ? TERMS_SAVE : TERMS_ADD}
          onTarget={props.onTarget}
          onNote={props.onNote}
          onSubmit={props.onSave}
        />
      ) : null}
      {props.formError !== undefined && !showForm ? (
        <p role="status">{props.formError}</p>
      ) : null}
      {props.conflictTarget !== undefined ? (
        <div>
          <p role="status">
            {TERMS_CONFLICT_PREFIX}
            {props.conflictTarget}
          </p>
          {props.editingExisting ? null : (
            <button type="button" onClick={props.onEditConflict}>
              {TERMS_EDIT_TARGET}
            </button>
          )}
        </div>
      ) : null}
      {term.inGlossary ? (
        <button ref={props.deleteRef} type="button" onClick={props.onAskDelete}>
          {TERMS_DELETE}
        </button>
      ) : null}
      {props.retranslate ? <p role="status">{TERMS_RETRANSLATE}</p> : null}
    </div>
  );
}
