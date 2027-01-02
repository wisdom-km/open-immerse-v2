// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { TranslationBlock } from "../../src/ui/translation-block.js";
import type { TranslationBlock as BlockView } from "../../src/ui/translation-types.js";

afterEach(() => {
  cleanup();
});

it("renders current markdown and retranslates once from the hover action", () => {
  const onRetranslate = vi.fn();
  render(
    <TranslationBlock
      block={view("current")}
      busy={false}
      onRetranslate={onRetranslate}
    />,
  );
  expect(screen.getByText("当前译文")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "重译" }));
  expect(onRetranslate).toHaveBeenCalledWith("b1");
  expect(screen.getByRole("button", { name: "复制" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "写笔记" })).toBeNull();
});

it("writes a note from the current block when the host provides the callback", () => {
  const onWriteNote = vi.fn();
  render(
    <TranslationBlock
      block={view("current")}
      busy={false}
      onRetranslate={() => undefined}
      onWriteNote={onWriteNote}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "写笔记" }));
  expect(onWriteNote).toHaveBeenCalledWith({
    text: "当前译文",
    sourceBlockId: "b1",
  });
});

it("shows the previous version and a disabled retranslate while retranslating", () => {
  render(
    <TranslationBlock
      block={view("retranslating")}
      busy={false}
      onRetranslate={() => undefined}
    />,
  );
  expect(screen.getByText("当前译文")).toBeTruthy();
  expect(screen.getByRole("status").textContent).toBe("正在重译…");
  const button = screen.getByRole("button", { name: "重译" });
  expect(button).toHaveProperty("disabled", true);
  expect(button.getAttribute("aria-disabled")).toBe("true");
});

it("keeps the previous version and maps previous_with_failure copy", () => {
  const onRetranslate = vi.fn();
  render(
    <TranslationBlock
      block={view("previous_with_failure", "network")}
      busy={false}
      onRetranslate={onRetranslate}
    />,
  );
  expect(screen.getByText("当前译文")).toBeTruthy();
  expect(screen.getByRole("status").textContent).toContain(
    "重译未成功（网络问题），仍显示上一版 · ",
  );
  expect(screen.getByRole("status").textContent).not.toContain("重试重试");
  fireEvent.click(screen.getByRole("button", { name: "重试" }));
  expect(onRetranslate).toHaveBeenCalledWith("b1");
});

it("maps never_succeeded copy from failureKind and does not invent source text", () => {
  render(
    <TranslationBlock
      block={view("never_succeeded", "check_failed")}
      busy={false}
      onRetranslate={() => undefined}
    />,
  );
  expect(screen.queryByText("当前译文")).toBeNull();
  expect(screen.getByRole("status").textContent).toContain(
    "未翻译（校验没过） · ",
  );
  expect(screen.getByRole("status").textContent).not.toContain("重译重译");
});

it("renders a pending skeleton without actions", () => {
  const { container } = render(
    <TranslationBlock
      block={view("pending")}
      busy={false}
      onRetranslate={() => undefined}
    />,
  );
  expect(container.querySelector(".oi-reader-block-pending")).toBeTruthy();
  expect(screen.queryByRole("button")).toBeNull();
});

it("shows failure detail on focus without parsing raw errors", () => {
  render(
    <TranslationBlock
      block={view("never_succeeded", "model_error")}
      busy={false}
      onRetranslate={() => undefined}
    />,
  );
  fireEvent.focus(screen.getByRole("status"));
  expect(
    screen.getByText(
      "翻译服务返回了错误或看不懂的结果。可以重试，或到设置 › 模型来源 换一个翻译服务 / 改选本地。",
    ),
  ).toBeTruthy();
});

function view(
  display: BlockView["display"],
  failureKind: BlockView["latest"]["failureKind"] = null,
): BlockView {
  const latest = stored(failureKind, display);
  return {
    display,
    shown:
      display === "never_succeeded" || display === "pending" ? null : latest,
    latest,
    doc:
      display === "never_succeeded" || display === "pending"
        ? null
        : documentOf(),
    formulaMarks: [],
  };
}

function documentOf(): NonNullable<BlockView["doc"]> {
  const src = { start: 0, end: 4 };
  return {
    fileId: null,
    title: "t",
    revision: "r1",
    truncated: false,
    headings: [],
    links: [],
    blocks: [
      {
        t: "paragraph",
        inline: [{ t: "text", v: "当前译文", src }],
        src,
      },
    ],
  };
}

function stored(
  failureKind: BlockView["latest"]["failureKind"],
  display: BlockView["display"],
): BlockView["latest"] {
  return {
    documentId: "paper" as BlockView["latest"]["documentId"],
    revisionId: "rev" as BlockView["latest"]["revisionId"],
    sourceBlockId: "b1" as BlockView["latest"]["sourceBlockId"],
    blockKind: "paragraph",
    version: 1,
    status:
      display === "retranslating"
        ? "retranslating"
        : display === "never_succeeded"
          ? "failed"
          : "success",
    failureKind,
    markdown: display === "never_succeeded" ? null : "当前译文",
    crops: [],
    formatVersion: "oi-md/1",
    model: { providerId: "p", modelId: "m" },
    targetLang: "zh-CN",
    cacheKey: "k",
    formulaDigest: "d",
    check: { result: "passed", codes: [] },
    updatedAt: "2026-12-28T00:00:00.000Z",
  };
}
