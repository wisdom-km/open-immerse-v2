// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { InlineNotice } from "../../src/ui/inline-notice.js";
import {
  NOTICE_BUDGET_EXHAUSTED,
  NOTICE_DISMISS,
} from "../../src/ui/translation-copy.js";

afterEach(() => {
  cleanup();
});

it("hides itself when the text is empty", () => {
  const { container } = render(
    <InlineNotice text="" onDismiss={() => undefined} />,
  );
  expect(container.textContent).toBe("");
});

it("shows budget copy without a settings link", () => {
  render(
    <InlineNotice
      text={NOTICE_BUDGET_EXHAUSTED}
      settings={false}
      onOpenSettings={() => undefined}
      onDismiss={() => undefined}
    />,
  );
  expect(screen.getByRole("status").textContent).toContain("已达上限");
  expect(screen.getByRole("status").textContent).toContain("占位");
  expect(screen.queryByText("去设置")).toBeNull();
});

it("opens settings only when the notice allows it", () => {
  const onOpenSettings = vi.fn();
  render(
    <InlineNotice
      text="AI 服务尚未配置。"
      settings
      onOpenSettings={onOpenSettings}
      onDismiss={() => undefined}
    />,
  );
  fireEvent.click(screen.getByText("去设置"));
  expect(onOpenSettings).toHaveBeenCalledTimes(1);
});

it("dismisses from the close button", () => {
  const onDismiss = vi.fn();
  render(<InlineNotice text="已取消翻译。" onDismiss={onDismiss} />);
  fireEvent.click(screen.getByRole("button", { name: NOTICE_DISMISS }));
  expect(onDismiss).toHaveBeenCalledTimes(1);
});
