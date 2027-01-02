import {
  useEffect,
  useRef,
  useState,
  type ReactElement,
  type SyntheticEvent,
} from "react";

import type { Citation, QaMessage } from "@oi/contracts";

import { AskAnswer } from "./ask-answer.js";
import type { AskPanelProps, QaAnswerView } from "./ask-client.js";
import { AskCitations } from "./ask-citations.js";
import { AskQuote } from "./ask-quote.js";
import { announceFor, AskStatus } from "./ask-status.js";
import {
  jumpedToPage,
  QA_ASK,
  QA_EMPTY,
  QA_NEW_CHAT,
  QA_QUESTION_LABEL,
  QA_STOP,
  QA_TITLE,
} from "./copy.js";
import { useAskSession } from "./use-ask-session.js";
import "./ask-panel.css";

export function AskPanel(props: AskPanelProps): ReactElement {
  const session = useAskSession(props.client, props.documentId);
  const [draft, setDraft] = useState("");
  const [jumpAnnounce, setJumpAnnounce] = useState<string | undefined>(
    undefined,
  );
  const [liveTurn, setLiveTurn] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const restoreFocus = useRef(false);
  const streaming = session.view?.snapshot.status === "streaming";
  const announce =
    jumpAnnounce ??
    (liveTurn && !streaming
      ? announceFor(session.view?.snapshot.status)
      : undefined);

  useEffect(() => {
    if (!streaming && restoreFocus.current) {
      restoreFocus.current = false;
      inputRef.current?.focus();
    }
  }, [streaming]);

  useEffect(() => {
    if (streaming) {
      setJumpAnnounce(undefined);
    }
  }, [streaming]);

  function onSubmit(event: SyntheticEvent<HTMLFormElement>): void {
    event.preventDefault();
    const question = draft.trim();
    if (question.length === 0) {
      return;
    }
    setJumpAnnounce(undefined);
    setLiveTurn(true);
    void session.ask(question, props.context).then((accepted) => {
      if (accepted) {
        setDraft("");
      }
    });
  }

  function onJumpToCitation(citation: Citation): void {
    props.onJumpToCitation(citation);
    if (citation.status === "located") {
      setJumpAnnounce(jumpedToPage(citation.page));
    }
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
        {session.messages.map((message) => (
          <ThreadMessage
            key={message.id}
            message={message}
            views={session.views}
            liveView={session.view}
            streaming={streaming}
            onStop={() => {
              restoreFocus.current = true;
              void session.stop();
            }}
            onJumpToCitation={onJumpToCitation}
          />
        ))}
        {orphanLiveView(session.messages, session.view) ? (
          <LiveAnswer
            view={session.view}
            streaming={streaming}
            onStop={() => {
              restoreFocus.current = true;
              void session.stop();
            }}
            onJumpToCitation={onJumpToCitation}
          />
        ) : null}
      </div>
      <AskQuote context={props.context} />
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
        <button
          type="button"
          onClick={() => {
            session.startNewChat();
            setJumpAnnounce(undefined);
            setLiveTurn(false);
            setDraft("");
          }}
        >
          {QA_NEW_CHAT}
        </button>
      </form>
    </aside>
  );
}

function ThreadMessage(props: {
  readonly message: QaMessage;
  readonly views: Readonly<Record<string, QaAnswerView>>;
  readonly liveView: QaAnswerView | undefined;
  readonly streaming: boolean;
  readonly onStop: () => void;
  readonly onJumpToCitation: (citation: Citation) => void;
}): ReactElement | null {
  if (props.message.role === "user") {
    return <p className="oi-qa-user">{props.message.markdown}</p>;
  }
  const view =
    props.liveView?.snapshot.messageId === props.message.id
      ? props.liveView
      : props.views[props.message.id];
  if (view === undefined) {
    return null;
  }
  return (
    <LiveAnswer
      view={view}
      streaming={
        props.streaming &&
        props.liveView?.snapshot.messageId === props.message.id
      }
      onStop={props.onStop}
      onJumpToCitation={props.onJumpToCitation}
    />
  );
}

function LiveAnswer(props: {
  readonly view: QaAnswerView | undefined;
  readonly streaming: boolean;
  readonly onStop: () => void;
  readonly onJumpToCitation: (citation: Citation) => void;
}): ReactElement | null {
  if (props.view === undefined) {
    return null;
  }
  return (
    <>
      <AskAnswer
        closedDocuments={props.view.closedDocuments}
        unclosedTail={props.view.snapshot.unclosedTail}
      />
      {props.streaming ? (
        <button type="button" onClick={props.onStop}>
          {QA_STOP}
        </button>
      ) : null}
      <AskCitations
        citations={props.view.snapshot.citations}
        onJumpToCitation={props.onJumpToCitation}
      />
    </>
  );
}

function orphanLiveView(
  messages: readonly QaMessage[],
  view: QaAnswerView | undefined,
): boolean {
  if (view === undefined) {
    return false;
  }
  return !messages.some(
    (message) =>
      message.role === "assistant" && message.id === view.snapshot.messageId,
  );
}
