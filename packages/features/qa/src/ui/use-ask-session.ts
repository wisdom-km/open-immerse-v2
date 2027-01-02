import { useEffect, useState } from "react";

import type { QaAskRequest, QaMessage, QaSession } from "@oi/contracts";

import type { QaAnswerView, QaClient } from "./ask-client.js";

export function useAskSession(client: QaClient, documentId: string) {
  const [sessions, setSessions] = useState<readonly QaSession[]>([]);
  const [messages, setMessages] = useState<readonly QaMessage[]>([]);
  const [view, setView] = useState<QaAnswerView | undefined>(undefined);
  const [jobId, setJobId] = useState<string | undefined>(undefined);
  const [gate, setGate] = useState<string | undefined>(undefined);

  useEffect(() => {
    let cancelled = false;
    void client.listSessions(documentId).then((result) => {
      if (!cancelled && result.ok) {
        setSessions(result.value);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [client, documentId]);

  useEffect(() => {
    return client.onAnswerDelta((next) => {
      setView(next);
    });
  }, [client]);

  async function ask(
    question: string,
    context: QaAskRequest["context"],
  ): Promise<boolean> {
    setGate(undefined);
    const result = await client.ask({
      documentId: documentId as QaAskRequest["documentId"],
      question,
      context,
    });
    if (!result.ok) {
      setGate(result.error.code);
      return false;
    }
    setJobId(result.value.jobId);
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
    }
    return true;
  }

  async function stop() {
    if (jobId === undefined) {
      return;
    }
    await client.cancel(jobId);
  }

  return { sessions, messages, view, jobId, gate, ask, stop };
}
