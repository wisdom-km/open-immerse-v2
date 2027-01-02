import type { MdDocument, QaAskRequest, QaStreamSnapshot } from "@oi/contracts";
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

export function fakeClient(options?: {
  askError?: string;
  view?: QaAnswerView;
}): QaClient & { asks: QaAskRequest[]; cancels: string[] } {
  const asks: QaAskRequest[] = [];
  const cancels: string[] = [];
  const listeners = new Set<(view: QaAnswerView) => void>();
  const view =
    options?.view ??
    ({
      snapshot: snapshot("streaming", "能量 $E=mc", []),
      closedDocuments: [emptyDoc("前文")],
    } satisfies QaAnswerView);
  return {
    asks,
    cancels,
    listSessions() {
      return Promise.resolve({ ok: true, value: [] });
    },
    getSession() {
      return Promise.resolve({
        ok: true,
        value: {
          session: {
            id: "session-1" as never,
            documentId: DOCUMENT_ID as never,
            createdAt: "2027-01-02T00:00:00.000Z",
            updatedAt: "2027-01-02T00:00:00.000Z",
          },
          messages: [
            {
              id: "message-user" as never,
              sessionId: "session-1" as never,
              role: "user",
              markdown: asks[0]?.question ?? "问题",
              citations: [],
              status: "completed",
              createdAt: "2027-01-02T00:00:00.000Z",
            },
          ],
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
      return Promise.resolve({
        ok: true,
        value: {
          jobId: "job-1" as never,
          sessionId: "session-1" as never,
          messageId: "message-2" as never,
        },
      });
    },
    cancel(jobId) {
      cancels.push(jobId);
      const cancelled = {
        snapshot: snapshot("cancelled", "", view.snapshot.citations),
        closedDocuments: view.closedDocuments,
      };
      for (const listener of listeners) {
        listener(cancelled);
      }
      return Promise.resolve({ ok: true, value: { jobId } });
    },
    getSnapshot() {
      return Promise.resolve({ ok: true, value: view });
    },
    onAnswerDelta(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

function snapshot(
  status: QaStreamSnapshot["status"],
  unclosedTail: string,
  citations: QaStreamSnapshot["citations"],
): QaStreamSnapshot {
  return {
    sessionId: "session-1" as never,
    messageId: "message-2" as never,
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
