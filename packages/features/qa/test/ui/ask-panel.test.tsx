// @vitest-environment happy-dom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { AskAnswer } from "../../src/ui/ask-answer.js";
import { AskPanel } from "../../src/ui/ask-panel.js";
import { DOCUMENT_ID, emptyDoc, fakeClient } from "./fake-qa-client.js";

afterEach(() => {
  cleanup();
});

const textContext = {
  kind: "text" as const,
  text: "Attention",
  captions: [],
};

it("AC-47 shows the unclosed tail as muted monospace and keeps closed blocks", () => {
  const { rerender } = render(
    <AskAnswer
      closedDocuments={[emptyDoc("前文")]}
      unclosedTail="能量 $E=mc"
    />,
  );
  const tail = screen.getByText("能量 $E=mc");
  expect(tail.tagName).toBe("PRE");
  expect(tail.className).toContain("oi-qa-unclosed");
  const closed = screen.getByText("前文");
  rerender(
    <AskAnswer
      closedDocuments={[emptyDoc("前文")]}
      unclosedTail="能量 $E=mc^2$"
    />,
  );
  expect(screen.getByText("前文")).toBe(closed);
  expect(screen.getByText("能量 $E=mc^2$")).toBeTruthy();
});

it("jumps from a located citation and marks unverified citations as text", async () => {
  const onJump = vi.fn();
  const client = fakeClient({
    view: {
      snapshot: {
        sessionId: "session-1" as never,
        messageId: "message-2" as never,
        closedBlocks: ["答"],
        unclosedTail: "",
        citations: [
          {
            id: "c1" as never,
            status: "located",
            documentId: DOCUMENT_ID as never,
            revisionId: "rev-1" as never,
            page: 4,
            blockId: "b1" as never,
            excerpt: "3.2.1 节",
            title: "Attention",
            authors: [],
            year: 2017,
            doi: null,
            arxivId: null,
            arxivVersion: null,
          },
          {
            id: "c2" as never,
            status: "unverified",
            excerpt: "unknown",
            documentId: DOCUMENT_ID as never,
            title: "Attention",
            authors: [],
            year: 2017,
            doi: null,
            arxivId: null,
            arxivVersion: null,
          },
        ],
        status: "completed",
        done: true,
      },
      closedDocuments: [emptyDoc("答")],
    },
  });
  render(
    <AskPanel
      client={client}
      documentId={DOCUMENT_ID}
      context={textContext}
      onJumpToCitation={onJump}
    />,
  );
  fireEvent.change(screen.getByLabelText("问题"), {
    target: { value: "结论？" },
  });
  fireEvent.click(screen.getByRole("button", { name: "提问" }));
  const jump = await screen.findByRole("button", {
    name: "跳到第 4 页 3.2.1 节",
  });
  fireEvent.click(jump);
  expect(onJump).toHaveBeenCalledTimes(1);
  expect(screen.getByText("未核对").tagName).toBe("SPAN");
  expect(screen.queryByRole("button", { name: "未核对" })).toBeNull();
  expect(screen.getByRole("status").textContent).toBe("已跳到第 4 页");
});

it("shows 停止生成 while streaming and announces completion once", async () => {
  const client = fakeClient();
  render(
    <AskPanel
      client={client}
      documentId={DOCUMENT_ID}
      context={textContext}
      onJumpToCitation={() => undefined}
    />,
  );
  const status = screen.getByRole("status");
  expect(status.getAttribute("aria-live")).toBe("polite");
  expect(status.getAttribute("aria-atomic")).toBe("true");
  fireEvent.change(screen.getByLabelText("问题"), {
    target: { value: "结论？" },
  });
  fireEvent.click(screen.getByRole("button", { name: "提问" }));
  const stop = await screen.findByRole("button", { name: "停止生成" });
  expect(screen.getByRole("status")).toBe(status);
  expect(screen.getByRole("status").textContent).toBe("");
  fireEvent.click(stop);
  await waitFor(() => {
    expect(client.cancels).toEqual(["job-1"]);
  });
  expect(screen.getByRole("status").textContent).toBe("已停止生成");
  expect(screen.getByLabelText("问题")).toBe(document.activeElement);
});

it("shows consent and budget gates inline without a settings button", async () => {
  const client = fakeClient({ askError: "budget_exhausted" });
  render(
    <AskPanel
      client={client}
      documentId={DOCUMENT_ID}
      context={textContext}
      onJumpToCitation={() => undefined}
      onOpenSettings={() => undefined}
    />,
  );
  fireEvent.change(screen.getByLabelText("问题"), {
    target: { value: "结论？" },
  });
  fireEvent.click(screen.getByRole("button", { name: "提问" }));
  expect(await screen.findByText("已达上限")).toBeTruthy();
  expect(screen.getByRole("status").textContent).toContain("已达上限");
  expect(screen.getByLabelText("问题")).toHaveProperty("value", "结论？");
  expect(screen.queryByRole("button", { name: "去设置" })).toBeNull();
});

it("keeps the draft and announces consent_required inline", async () => {
  const client = fakeClient({ askError: "consent_required" });
  render(
    <AskPanel
      client={client}
      documentId={DOCUMENT_ID}
      context={textContext}
      onJumpToCitation={() => undefined}
    />,
  );
  fireEvent.change(screen.getByLabelText("问题"), {
    target: { value: "还没发出的问题" },
  });
  fireEvent.click(screen.getByRole("button", { name: "提问" }));
  expect(
    await screen.findByText("需要同意向服务商发送问答上下文"),
  ).toBeTruthy();
  expect(screen.getByLabelText("问题")).toHaveProperty(
    "value",
    "还没发出的问题",
  );
});

it("shows 去设置 only when the provider is missing and the callback exists", async () => {
  const onOpenSettings = vi.fn();
  const client = fakeClient({ askError: "provider_not_configured" });
  render(
    <AskPanel
      client={client}
      documentId={DOCUMENT_ID}
      context={textContext}
      onJumpToCitation={() => undefined}
      onOpenSettings={onOpenSettings}
    />,
  );
  fireEvent.change(screen.getByLabelText("问题"), {
    target: { value: "结论？" },
  });
  fireEvent.click(screen.getByRole("button", { name: "提问" }));
  fireEvent.click(await screen.findByRole("button", { name: "去设置" }));
  expect(onOpenSettings).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("status")).toBeTruthy();
  expect(screen.getByLabelText("问题")).toHaveProperty("value", "结论？");
});

it("reuses the same sessionId across two asks and keeps both turns", async () => {
  const client = fakeClient({ completeAnswers: true });
  render(
    <AskPanel
      client={client}
      documentId={DOCUMENT_ID}
      context={textContext}
      onJumpToCitation={() => undefined}
    />,
  );
  fireEvent.change(screen.getByLabelText("问题"), {
    target: { value: "第一问" },
  });
  fireEvent.click(screen.getByRole("button", { name: "提问" }));
  expect(await screen.findByText("第一问")).toBeTruthy();
  expect(await screen.findByText("答：第一问")).toBeTruthy();
  expect(screen.getByRole("status").textContent).toBe("回答已完成");
  fireEvent.change(screen.getByLabelText("问题"), {
    target: { value: "第二问" },
  });
  fireEvent.click(screen.getByRole("button", { name: "提问" }));
  expect(await screen.findByText("第二问")).toBeTruthy();
  expect(await screen.findByText("答：第二问")).toBeTruthy();
  expect(screen.getByText("第一问")).toBeTruthy();
  expect(screen.getByText("答：第一问")).toBeTruthy();
  expect(client.asks).toHaveLength(2);
  expect(client.asks[0]?.sessionId).toBeUndefined();
  expect(client.asks[1]?.sessionId).toBe("session-1");
});

it("restores the latest session messages when the panel remounts", async () => {
  const client = fakeClient({
    history: {
      sessions: [
        {
          id: "session-old" as never,
          documentId: DOCUMENT_ID as never,
          createdAt: "2027-01-02T00:00:00.000Z",
          updatedAt: "2027-01-02T00:01:00.000Z",
        },
      ],
      messages: [
        {
          id: "message-user" as never,
          sessionId: "session-old" as never,
          role: "user",
          markdown: "历史问题",
          citations: [],
          status: "completed",
          createdAt: "2027-01-02T00:00:00.000Z",
        },
        {
          id: "message-answer" as never,
          sessionId: "session-old" as never,
          role: "assistant",
          markdown: "历史回答",
          citations: [],
          status: "completed",
          createdAt: "2027-01-02T00:00:01.000Z",
        },
      ],
      views: {
        "message-answer": {
          snapshot: {
            sessionId: "session-old" as never,
            messageId: "message-answer" as never,
            closedBlocks: ["历史回答"],
            unclosedTail: "",
            citations: [],
            status: "completed",
            done: true,
          },
          closedDocuments: [emptyDoc("历史回答")],
        },
      },
    },
  });
  const { unmount } = render(
    <AskPanel
      client={client}
      documentId={DOCUMENT_ID}
      context={textContext}
      onJumpToCitation={() => undefined}
    />,
  );
  expect(await screen.findByText("历史问题")).toBeTruthy();
  expect(await screen.findByText("历史回答")).toBeTruthy();
  expect(client.getSessionIds).toEqual(["session-old"]);
  unmount();
  render(
    <AskPanel
      client={client}
      documentId={DOCUMENT_ID}
      context={textContext}
      onJumpToCitation={() => undefined}
    />,
  );
  expect(await screen.findByText("历史问题")).toBeTruthy();
  expect(await screen.findByText("历史回答")).toBeTruthy();
  expect(client.getSessionIds).toEqual(["session-old", "session-old"]);
});

it("keeps a persistent status node and announces a completed answer", async () => {
  const client = fakeClient({ completeAnswers: true });
  render(
    <AskPanel
      client={client}
      documentId={DOCUMENT_ID}
      context={textContext}
      onJumpToCitation={() => undefined}
    />,
  );
  const status = screen.getByRole("status");
  expect(status.getAttribute("aria-live")).toBe("polite");
  expect(status.getAttribute("aria-atomic")).toBe("true");
  fireEvent.change(screen.getByLabelText("问题"), {
    target: { value: "结论？" },
  });
  fireEvent.click(screen.getByRole("button", { name: "提问" }));
  await waitFor(() => {
    expect(screen.getByRole("status").textContent).toBe("回答已完成");
  });
  expect(screen.getByRole("status")).toBe(status);
});

it("renders no inline style tags in the ask panel", () => {
  const client = fakeClient();
  const { container } = render(
    <AskPanel
      client={client}
      documentId={DOCUMENT_ID}
      context={textContext}
      onJumpToCitation={() => undefined}
    />,
  );
  expect(container.querySelectorAll("style")).toHaveLength(0);
  expect(container.querySelectorAll("[style]")).toHaveLength(0);
  const thread = container.querySelector(".oi-qa-thread");
  expect(thread).toBeTruthy();
});

it("shows the selected quote above the question when context text is present", () => {
  const client = fakeClient();
  render(
    <AskPanel
      client={client}
      documentId={DOCUMENT_ID}
      context={{
        kind: "text",
        text: "scaled dot-product attention",
        captions: [],
      }}
      onJumpToCitation={() => undefined}
    />,
  );
  expect(screen.getByText("引文")).toBeTruthy();
  expect(screen.getByText("scaled dot-product attention")).toBeTruthy();
  const quote = screen
    .getByText("scaled dot-product attention")
    .closest("blockquote");
  const question = screen.getByLabelText("问题");
  expect(quote).toBeTruthy();
  expect(
    quote !== null &&
      (quote.compareDocumentPosition(question) &
        Node.DOCUMENT_POSITION_FOLLOWING) !==
        0,
  ).toBe(true);
});

it("hides the quote when context text is empty", () => {
  const client = fakeClient();
  render(
    <AskPanel
      client={client}
      documentId={DOCUMENT_ID}
      context={{ kind: "text", text: "   ", captions: [] }}
      onJumpToCitation={() => undefined}
    />,
  );
  expect(screen.queryByText("引文")).toBeNull();
});

it("sends a non-empty quote on qa.ask when submitting with selected context", async () => {
  const client = fakeClient({ completeAnswers: true });
  render(
    <AskPanel
      client={client}
      documentId={DOCUMENT_ID}
      context={{
        kind: "text",
        text: "scaled dot-product attention",
        captions: [],
      }}
      onJumpToCitation={() => undefined}
    />,
  );
  fireEvent.change(screen.getByLabelText("问题"), {
    target: { value: "这句话是什么意思？" },
  });
  fireEvent.click(screen.getByRole("button", { name: "提问" }));
  await waitFor(() => {
    expect(client.asks).toHaveLength(1);
  });
  expect(client.asks[0]?.quote?.quote.exact).toBe(
    "scaled dot-product attention",
  );
  expect(client.asks[0]?.context.text).toBe("scaled dot-product attention");
});

it("starts a new chat without deleting the previous session", async () => {
  const client = fakeClient({ completeAnswers: true });
  render(
    <AskPanel
      client={client}
      documentId={DOCUMENT_ID}
      context={textContext}
      onJumpToCitation={() => undefined}
    />,
  );
  fireEvent.change(screen.getByLabelText("问题"), {
    target: { value: "旧话题" },
  });
  fireEvent.click(screen.getByRole("button", { name: "提问" }));
  expect(await screen.findByText("旧话题")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "新对话" }));
  expect(screen.queryByText("旧话题")).toBeNull();
  fireEvent.change(screen.getByLabelText("问题"), {
    target: { value: "新话题" },
  });
  fireEvent.click(screen.getByRole("button", { name: "提问" }));
  expect(await screen.findByText("新话题")).toBeTruthy();
  expect(client.asks[1]?.sessionId).toBeUndefined();
  const listed = await client.listSessions(DOCUMENT_ID);
  expect(listed.ok && listed.value).toHaveLength(2);
});
