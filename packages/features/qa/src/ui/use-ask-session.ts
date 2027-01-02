import { useEffect, useState } from "react";

import type { QaAskRequest, QaMessage, QaSession } from "@oi/contracts";

import type { QaAnswerView, QaClient } from "./ask-client.js";
import { quoteFromContext } from "./quote-from-context.js";

type AnswerViews = Readonly<Record<string, QaAnswerView>>;

export function useAskSession(client: QaClient, documentId: string) {
  const [sessions, setSessions] = useState<readonly QaSession[]>([]);
  const [sessionId, setSessionId] = useState<string | undefined>(undefined);
  const [messages, setMessages] = useState<readonly QaMessage[]>([]);
  const [views, setViews] = useState<AnswerViews>({});
  const [view, setView] = useState<QaAnswerView | undefined>(undefined);
  const [jobId, setJobId] = useState<string | undefined>(undefined);
  const [gate, setGate] = useState<string | undefined>(undefined);

  useEffect(() => {
    let cancelled = false;
    setSessions([]);
    setSessionId(undefined);
    setMessages([]);
    setViews({});
    setView(undefined);
    setJobId(undefined);
    setGate(undefined);
    void restoreLatestSession(client, documentId).then((restored) => {
      if (cancelled || restored === undefined) {
        return;
      }
      setSessions(restored.sessions);
      if (restored.sessionId === undefined) {
        return;
      }
      setSessionId(restored.sessionId);
      setMessages(restored.messages);
      setViews(restored.views);
      setView(restored.view);
    });
    return () => {
      cancelled = true;
    };
  }, [client, documentId]);

  useEffect(() => {
    return client.onAnswerDelta((next) => {
      setView(next);
      setViews((current) => ({
        ...current,
        [next.snapshot.messageId]: next,
      }));
    });
  }, [client]);

  async function ask(
    question: string,
    context: QaAskRequest["context"],
  ): Promise<boolean> {
    setGate(undefined);
    const result = await client.ask(
      askRequest(documentId, question, context, sessionId),
    );
    if (!result.ok) {
      setGate(result.error.code);
      return false;
    }
    setJobId(result.value.jobId);
    setSessionId(result.value.sessionId);
    const session = await client.getSession(result.value.sessionId);
    if (session.ok) {
      setMessages(session.value.messages);
    }
    const snapshot = await client.getSnapshot({
      sessionId: result.value.sessionId,
      messageId: result.value.messageId,
    });
    if (snapshot.ok) {
      setView(snapshot.value);
      setViews((current) => ({
        ...current,
        [result.value.messageId]: snapshot.value,
      }));
    }
    return true;
  }

  async function stop() {
    if (jobId === undefined) {
      return;
    }
    await client.cancel(jobId);
  }

  function startNewChat() {
    setSessionId(undefined);
    setMessages([]);
    setViews({});
    setView(undefined);
    setJobId(undefined);
    setGate(undefined);
  }

  return {
    sessions,
    sessionId,
    messages,
    views,
    view,
    jobId,
    gate,
    ask,
    stop,
    startNewChat,
  };
}

function askRequest(
  documentId: string,
  question: string,
  context: QaAskRequest["context"],
  sessionId: string | undefined,
): QaAskRequest {
  const quote = quoteFromContext(documentId, context);
  const request: QaAskRequest = {
    documentId: documentId as QaAskRequest["documentId"],
    question,
    context,
    ...(quote === undefined ? {} : { quote }),
  };
  if (sessionId === undefined) {
    return request;
  }
  return {
    ...request,
    sessionId: sessionId as NonNullable<QaAskRequest["sessionId"]>,
  };
}

async function restoreLatestSession(
  client: QaClient,
  documentId: string,
): Promise<
  | {
      readonly sessions: readonly QaSession[];
      readonly sessionId: string | undefined;
      readonly messages: readonly QaMessage[];
      readonly views: AnswerViews;
      readonly view: QaAnswerView | undefined;
    }
  | undefined
> {
  const listed = await client.listSessions(documentId);
  if (!listed.ok) {
    return undefined;
  }
  const latest = latestSession(listed.value);
  if (latest === undefined) {
    return {
      sessions: listed.value,
      sessionId: undefined,
      messages: [],
      views: {},
      view: undefined,
    };
  }
  const session = await client.getSession(latest.id);
  if (!session.ok) {
    return {
      sessions: listed.value,
      sessionId: undefined,
      messages: [],
      views: {},
      view: undefined,
    };
  }
  const views = await loadAssistantViews(
    client,
    session.value.session.id,
    session.value.messages,
  );
  return {
    sessions: listed.value,
    sessionId: session.value.session.id,
    messages: session.value.messages,
    views,
    view: lastAssistantView(session.value.messages, views),
  };
}

function latestSession(sessions: readonly QaSession[]): QaSession | undefined {
  let latest: QaSession | undefined;
  for (const session of sessions) {
    if (latest === undefined || session.updatedAt >= latest.updatedAt) {
      latest = session;
    }
  }
  return latest;
}

async function loadAssistantViews(
  client: QaClient,
  sessionId: string,
  messages: readonly QaMessage[],
): Promise<AnswerViews> {
  const views: Record<string, QaAnswerView> = {};
  for (const message of messages) {
    if (message.role !== "assistant") {
      continue;
    }
    const snapshot = await client.getSnapshot({
      sessionId,
      messageId: message.id,
    });
    if (snapshot.ok) {
      views[message.id] = snapshot.value;
    }
  }
  return views;
}

function lastAssistantView(
  messages: readonly QaMessage[],
  views: AnswerViews,
): QaAnswerView | undefined {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (message?.role === "assistant") {
      return views[message.id];
    }
  }
  return undefined;
}
