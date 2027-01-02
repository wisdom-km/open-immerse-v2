import {
  useEffect,
  useRef,
  useState,
  type ReactElement,
  type SyntheticEvent,
} from "react";

import { AskAnswer } from "./ask-answer.js";
import type { AskPanelProps } from "./ask-client.js";
import { AskCitations } from "./ask-citations.js";
import { announceFor, AskStatus } from "./ask-status.js";
import {
  QA_ASK,
  QA_EMPTY,
  QA_QUESTION_LABEL,
  QA_STOP,
  QA_TITLE,
} from "./copy.js";
import { useAskSession } from "./use-ask-session.js";
import "./ask-panel.css";

export function AskPanel(props: AskPanelProps): ReactElement {
  const session = useAskSession(props.client, props.documentId);
  const [draft, setDraft] = useState("");
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const restoreFocus = useRef(false);
  const streaming = session.view?.snapshot.status === "streaming";
  const announce = streaming
    ? undefined
    : announceFor(session.view?.snapshot.status);

  useEffect(() => {
    if (!streaming && restoreFocus.current) {
      restoreFocus.current = false;
      inputRef.current?.focus();
    }
  }, [streaming]);

  function onSubmit(event: SyntheticEvent<HTMLFormElement>): void {
    event.preventDefault();
    const question = draft.trim();
    if (question.length === 0) {
      return;
    }
    void session.ask(question, props.context).then((accepted) => {
      if (accepted) {
        setDraft("");
      }
    });
  }

  return (
    <aside className="oi-qa-panel" aria-label={QA_TITLE}>
      <h2>{QA_TITLE}</h2>
      <AskStatus
        code={session.gate}
        announce={announce}
        onOpenSettings={props.onOpenSettings}
      />
      <div className="oi-qa-thread">
        {session.messages.length === 0 && session.view === undefined ? (
          <p>{QA_EMPTY}</p>
        ) : null}
        {session.messages
          .filter((message) => message.role === "user")
          .map((message) => (
            <p key={message.id}>{message.markdown}</p>
          ))}
        {session.view !== undefined ? (
          <>
            <AskAnswer
              closedDocuments={session.view.closedDocuments}
              unclosedTail={session.view.snapshot.unclosedTail}
            />
            {streaming ? (
              <button
                type="button"
                onClick={() => {
                  restoreFocus.current = true;
                  void session.stop();
                }}
              >
                {QA_STOP}
              </button>
            ) : null}
            <AskCitations
              citations={session.view.snapshot.citations}
              onJumpToCitation={props.onJumpToCitation}
            />
          </>
        ) : null}
      </div>
      <form onSubmit={onSubmit}>
        <label>
          {QA_QUESTION_LABEL}
          <textarea
            ref={inputRef}
            value={draft}
            onChange={(event) => {
              setDraft(event.target.value);
            }}
          />
        </label>
        <button type="submit">{QA_ASK}</button>
      </form>
    </aside>
  );
}
