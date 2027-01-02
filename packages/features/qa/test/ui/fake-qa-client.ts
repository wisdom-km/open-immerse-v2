import type {
  MdDocument,
  QaAskRequest,
  QaMessage,
  QaSession,
  QaStreamSnapshot,
} from "@oi/contracts";
import { expect, it } from "vitest";

import type { QaAnswerView, QaClient } from "../../src/ui/ask-client.js";
import { DOCUMENT_ID } from "../../src/testing/fakes.js";

export { DOCUMENT_ID };

export function emptyDoc(text: string): MdDocument {
  return {
    fileId: null,
    title: "",
    revision: text,
    blocks: [
      {
        t: "paragraph",
        inline: [{ t: "text", v: text, src: { start: 0, end: text.length } }],
        src: { start: 0, end: text.length },
      },
    ],
    headings: [],
    links: [],
    truncated: false,
  };
}

export type FakeQaHistory = {
  readonly sessions: readonly QaSession[];
  readonly messages: readonly QaMessage[];
  readonly views: Readonly<Record<string, QaAnswerView>>;
};

export function fakeClient(options?: {
  askError?: string;
  view?: QaAnswerView;
  completeAnswers?: boolean;
  history?: FakeQaHistory;
}): QaClient & {
  asks: QaAskRequest[];
  cancels: string[];
  getSessionIds: string[];
} {
  const asks: QaAskRequest[] = [];
  const cancels: string[] = [];
  const getSessionIds: string[] = [];
  const listeners = new Set<(view: QaAnswerView) => void>();
  const sessions = new Map<string, QaSession>();
  const messages = new Map<string, QaMessage[]>();
  const views = new Map<string, QaAnswerView>();
  let sessionSeq = 0;
  let messageSeq = 0;
  const fallbackView =
    options?.view ??
    ({
      snapshot: snapshot(
        "session-1",
        "message-2",
        "streaming",
        "能量 $E=mc",
        [],
      ),
      closedDocuments: [emptyDoc("前文")],
    } satisfies QaAnswerView);

  if (options?.history !== undefined) {
    for (const session of options.history.sessions) {
      sessions.set(session.id, session);
    }
    for (const message of options.history.messages) {
      const list = messages.get(message.sessionId) ?? [];
      list.push(message);
      messages.set(message.sessionId, list);
    }
    for (const [messageId, view] of Object.entries(options.history.views)) {
      views.set(messageId, view);
    }
  }

  return {
    asks,
    cancels,
    getSessionIds,
    listSessions() {
      return Promise.resolve({
        ok: true,
        value: [...sessions.values()].sort((left, right) =>
          left.updatedAt.localeCompare(right.updatedAt),
        ),
      });
    },
    getSession(sessionId) {
      getSessionIds.push(sessionId);
      const session = sessions.get(sessionId);
      if (session === undefined) {
        return Promise.resolve({
          ok: false,
          error: { code: "not_found" },
        });
      }
      return Promise.resolve({
        ok: true,
        value: {
          session,
          messages: messages.get(sessionId) ?? [],
        },
      });
    },
    ask(request) {
      asks.push(request);
      if (options?.askError !== undefined) {
        return Promise.resolve({
          ok: false,
          error: { code: options.askError },
        });
      }
      const sessionId = request.sessionId ?? nextSessionId();
      const userId = nextMessageId();
      const assistantId = nextMessageId();
      const now = `2027-01-02T00:00:${String(asks.length).padStart(2, "0")}.000Z`;
      const existing = sessions.get(sessionId);
      sessions.set(sessionId, {
        id: sessionId as QaSession["id"],
        documentId: DOCUMENT_ID as QaSession["documentId"],
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      });
      const thread = messages.get(sessionId) ?? [];
      thread.push(
        userMessage(userId, sessionId, request.question, now),
        assistantMessage(assistantId, sessionId, now),
      );
      messages.set(sessionId, thread);
      const view = viewForAsk(
        options,
        fallbackView,
        sessionId,
        assistantId,
        request.question,
      );
      views.set(assistantId, view);
      return Promise.resolve({
        ok: true,
        value: {
          jobId: `job-${String(asks.length)}` as never,
          sessionId: sessionId as never,
          messageId: assistantId as never,
        },
      });
    },
    cancel(jobId) {
      cancels.push(jobId);
      const current = [...views.values()].at(-1) ?? fallbackView;
      const cancelled = {
        snapshot: snapshot(
          current.snapshot.sessionId,
          current.snapshot.messageId,
          "cancelled",
          "",
          current.snapshot.citations,
        ),
        closedDocuments: current.closedDocuments,
      };
      views.set(current.snapshot.messageId, cancelled);
      for (const listener of listeners) {
        listener(cancelled);
      }
      return Promise.resolve({ ok: true, value: { jobId } });
    },
    getSnapshot(input) {
      const stored = views.get(input.messageId);
      if (stored !== undefined) {
        return Promise.resolve({ ok: true, value: stored });
      }
      return Promise.resolve({ ok: true, value: fallbackView });
    },
    onAnswerDelta(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };

  function nextSessionId(): string {
    sessionSeq += 1;
    return `session-${String(sessionSeq)}`;
  }

  function nextMessageId(): string {
    messageSeq += 1;
    return `message-${String(messageSeq)}`;
  }
}

function viewForAsk(
  options:
    | {
        askError?: string;
        view?: QaAnswerView;
        completeAnswers?: boolean;
        history?: FakeQaHistory;
      }
    | undefined,
  fallbackView: QaAnswerView,
  sessionId: string,
  assistantId: string,
  question: string,
): QaAnswerView {
  if (options?.completeAnswers === true) {
    const answer = `答：${question}`;
    return {
      snapshot: snapshot(sessionId, assistantId, "completed", "", []),
      closedDocuments: [emptyDoc(answer)],
    };
  }
  if (options?.view !== undefined) {
    return {
      snapshot: {
        ...options.view.snapshot,
        sessionId: sessionId as QaStreamSnapshot["sessionId"],
        messageId: assistantId as QaStreamSnapshot["messageId"],
      },
      closedDocuments: options.view.closedDocuments,
    };
  }
  return {
    snapshot: {
      ...fallbackView.snapshot,
      sessionId: sessionId as QaStreamSnapshot["sessionId"],
      messageId: assistantId as QaStreamSnapshot["messageId"],
    },
    closedDocuments: fallbackView.closedDocuments,
  };
}

function userMessage(
  id: string,
  sessionId: string,
  markdown: string,
  createdAt: string,
): QaMessage {
  return {
    id: id as QaMessage["id"],
    sessionId: sessionId as QaMessage["sessionId"],
    role: "user",
    markdown,
    citations: [],
    status: "completed",
    createdAt,
  };
}

function assistantMessage(
  id: string,
  sessionId: string,
  createdAt: string,
): QaMessage {
  return {
    id: id as QaMessage["id"],
    sessionId: sessionId as QaMessage["sessionId"],
    role: "assistant",
    markdown: "",
    citations: [],
    status: "streaming",
    createdAt,
  };
}

function snapshot(
  sessionId: string,
  messageId: string,
  status: QaStreamSnapshot["status"],
  unclosedTail: string,
  citations: QaStreamSnapshot["citations"],
): QaStreamSnapshot {
  return {
    sessionId: sessionId as QaStreamSnapshot["sessionId"],
    messageId: messageId as QaStreamSnapshot["messageId"],
    closedBlocks: ["前文"],
    unclosedTail,
    citations: [...citations],
    status,
    done: status !== "streaming",
    ...(status === "failed" || status === "cancelled"
      ? { error: { code: status } }
      : {}),
  };
}

it("exposes a fake qa client for panel tests", () => {
  const client = fakeClient();
  expect(typeof client.ask).toBe("function");
  expect(typeof client.cancel).toBe("function");
});
