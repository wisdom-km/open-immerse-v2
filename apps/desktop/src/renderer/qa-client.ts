import { renderMarkdown } from "@oi/feature-markdown";
import type { QaAnswerView, QaClient } from "@oi/feature-qa/ui";

type QaApi = Window["oi"]["qa"];
type Snapshot = Extract<
  Awaited<ReturnType<QaApi["getSnapshot"]>>,
  { ok: true }
>["value"];

const missing = {
  ok: false as const,
  error: { code: "handler_threw" },
};

export function desktopQaClient(): QaClient {
  return {
    listSessions(documentId) {
      return callQa((qa) => qa.listSessions({ documentId }));
    },
    getSession(sessionId) {
      return callQa((qa) => qa.getSession({ sessionId }));
    },
    ask(request) {
      return callQa((qa) => qa.ask(request));
    },
    cancel(jobId) {
      return callQa((qa) => qa.cancel({ jobId }));
    },
    async getSnapshot(input) {
      const result = await callQa((qa) => qa.getSnapshot(input));
      if (!result.ok) {
        return result;
      }
      return { ok: true, value: answerView(result.value) };
    },
    onAnswerDelta(listener) {
      const qa = readQaOi();
      if (qa === undefined) {
        return () => undefined;
      }
      return qa.onAnswerDelta((snapshot) => {
        listener(answerView(snapshot));
      });
    },
  } as QaClient;
}

function answerView(snapshot: Snapshot): QaAnswerView {
  return {
    snapshot: snapshot as QaAnswerView["snapshot"],
    closedDocuments: snapshot.closedBlocks.map((block) =>
      renderMarkdown(block, "answer"),
    ),
  };
}

function callQa<T>(read: (qa: QaApi) => Promise<T>): Promise<T> {
  const qa = readQaOi();
  if (qa === undefined) {
    return Promise.resolve(missing as T);
  }
  return read(qa);
}

function readQaOi(): QaApi | undefined {
  const host = window as unknown as { oi?: { readonly qa?: QaApi } };
  return host.oi?.qa;
}
