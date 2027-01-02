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
  fireEvent.change(screen.getByLabelText("问题"), {
    target: { value: "结论？" },
  });
  fireEvent.click(screen.getByRole("button", { name: "提问" }));
  const stop = await screen.findByRole("button", { name: "停止生成" });
  expect(screen.queryByRole("status")).toBeNull();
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
  expect(await screen.findByRole("status")).toBeTruthy();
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
