// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { TermsSidebar } from "../../src/ui/terms-sidebar.js";
import {
  DOC,
  fakeClient,
  jobId,
  sampleQuote,
  sampleTerm,
} from "./fake-terms-client.js";

afterEach(() => {
  cleanup();
});

function renderSidebar(
  client: ReturnType<typeof fakeClient>,
  extra: {
    onJumpToPage?: (page: number) => void;
    onOpenAiSettings?: () => void;
    onClose?: () => void;
    onCancelExtraction?: (jobId: string) => void;
  } = {},
) {
  return render(
    <TermsSidebar
      client={client}
      documentId={DOC}
      onJumpToPage={extra.onJumpToPage ?? (() => undefined)}
      onOpenAiSettings={extra.onOpenAiSettings ?? (() => undefined)}
      onClose={extra.onClose ?? (() => undefined)}
      onCancelExtraction={extra.onCancelExtraction}
    />,
  );
}

it("auto-starts extraction when get returns idle", async () => {
  const term = sampleTerm({ termId: "t1", surface: "attention" });
  const client = fakeClient({
    state: { status: "idle", terms: [term] },
  });
  renderSidebar(client);
  expect(await screen.findByText("attention")).toBeTruthy();
  expect(client.retry).toHaveBeenCalledWith({ documentId: DOC });
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.getByRole("heading", { name: "术语" })).toBeTruthy();
  expect(screen.queryByRole("tab")).toBeNull();
});

it("does not auto-prompt after decline and offers a manual extract", async () => {
  const client = fakeClient({
    state: {
      status: "declined",
      terms: [sampleTerm({ termId: "t1", surface: "BLEU" })],
    },
  });
  renderSidebar(client);
  expect(await screen.findByRole("status")).toHaveProperty(
    "textContent",
    expect.stringContaining("还没有抽取术语"),
  );
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(client.retry).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "抽取术语…" }));
  expect(client.retry).toHaveBeenCalledWith({ documentId: DOC });
});

it("shows the three-button consent dialog with unknown cost", async () => {
  const client = fakeClient({
    state: {
      status: "needs_consent",
      quote: sampleQuote({ estCost: "unknown" }),
      terms: [],
    },
  });
  renderSidebar(client);
  const dialog = await screen.findByRole("dialog");
  expect(dialog.textContent).toContain("acme");
  expect(dialog.textContent).toContain("m1");
  expect(dialog.textContent).toContain("只发文字层文本");
  expect(dialog.textContent).toContain("未知");
  expect(dialog.textContent).not.toMatch(/费用\s*0/);
  const buttons = [...dialog.querySelectorAll("button")].map(
    (button) => button.textContent,
  );
  expect(buttons).toEqual(["取消", "以后都同意此服务商", "本次同意"]);
  expect(document.activeElement?.textContent).toBe("取消");
  expect(screen.queryByRole("button", { name: "允许" })).toBeNull();
  fireEvent(
    dialog,
    new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
  );
});

it("cancels consent with Escape", async () => {
  const client = fakeClient({
    state: {
      status: "needs_consent",
      quote: sampleQuote(),
      terms: [],
    },
  });
  renderSidebar(client);
  const dialog = await screen.findByRole("dialog");
  fireEvent(dialog, new Event("cancel", { bubbles: true, cancelable: true }));
  expect(client.answerExtractionConsent).toHaveBeenCalledWith({
    documentId: DOC,
    decision: "cancel",
  });
});

it("keeps saved terms and a settings action when not configured", async () => {
  const openSettings = vi.fn();
  const client = fakeClient({
    state: {
      status: "not_configured",
      terms: [sampleTerm({ termId: "t1", surface: "softmax" })],
    },
  });
  renderSidebar(client, { onOpenAiSettings: openSettings });
  expect(await screen.findByRole("status")).toHaveProperty(
    "textContent",
    expect.stringContaining("还没有选术语抽取服务"),
  );
  expect(screen.getByText("softmax")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "去设置" }));
  expect(openSettings).toHaveBeenCalledTimes(1);
});

it("shows budget block without dead settings links", async () => {
  const client = fakeClient({
    state: {
      status: "blocked_budget",
      quote: sampleQuote({
        estCost: 3,
        perPaperCap: 1,
        wouldExceed: "per_paper",
      }),
      terms: [sampleTerm({ termId: "t1", surface: "encoder" })],
    },
  });
  renderSidebar(client);
  expect(await screen.findByText(/超过每篇上限/)).toBeTruthy();
  expect(screen.getByText("encoder")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "去设置" })).toBeNull();
  expect(screen.queryByText("调整上限")).toBeNull();
});

it("shows extracting progress and supports cancel", async () => {
  const cancel = vi.fn();
  const client = fakeClient({
    state: {
      status: "extracting",
      jobId: jobId("job-9"),
      pagesDone: 2,
      pagesTotal: 5,
      spent: "unknown",
      terms: [sampleTerm({ termId: "t1", surface: "decoder" })],
    },
  });
  renderSidebar(client, { onCancelExtraction: cancel });
  const status = await screen.findByRole("status");
  expect(status.textContent).toContain("第 2 / 5 页");
  expect(screen.getByText("decoder")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "取消抽取" }));
  expect(cancel).toHaveBeenCalledWith("job-9");
});

it("shows failure and no-text-layer reasons with saved terms", async () => {
  const failed = fakeClient({
    state: {
      status: "failed",
      failureKind: "network",
      terms: [sampleTerm({ termId: "t1", surface: "logit" })],
    },
  });
  const first = renderSidebar(failed);
  expect(await screen.findByText(/网络问题/)).toBeTruthy();
  expect(screen.getByText("logit")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "重试" }));
  expect(failed.retry).toHaveBeenCalled();
  first.unmount();

  const empty = fakeClient({
    state: {
      status: "no_text_layer",
      terms: [sampleTerm({ termId: "t2", surface: "scan" })],
    },
  });
  renderSidebar(empty);
  expect(await screen.findByText(/没有可用的文字层/)).toBeTruthy();
  expect(screen.getByText("scan")).toBeTruthy();
});
