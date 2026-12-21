// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { ViewModeEmpty } from "../../src/ui/view-mode-empty.js";

const APPROVED_EMPTY = "这篇论文还没有译文。可以先读原文文字层";
const APPROVED_WIN = "切到原文（Ctrl+1）";
const APPROVED_MAC = "切到原文（⌘1）";
const OLD_EMPTY = "本阶段暂不提供译文，请先阅读原文。";
const OLD_DEGRADE = "解析服务尚未配置。";
const APPROVED_DEGRADE = "AI 服务尚未配置。";

afterEach(() => {
  cleanup();
  setAgent("");
});

it("uses the approved Windows sentence and a text link", () => {
  setAgent("Windows");
  const onOriginal = vi.fn();
  render(<ViewModeEmpty onOriginal={onOriginal} />);
  const region = emptyRegion();
  expect(region.style.textAlign).toBe("center");
  expect(region.style.alignItems).toBe("");
  expect(region.style.justifyContent).toBe("");
  expect(copyText(region)).toBe(APPROVED_EMPTY);
  expect(screen.queryByText(OLD_EMPTY)).toBeNull();
  expect(
    region.querySelector("[data-slot='view-mode-empty-degrade']")?.textContent,
  ).toBe("");
  expect(region.querySelectorAll("button")).toHaveLength(0);
  expect(screen.queryByRole("button", { name: "开始翻译" })).toBeNull();
  expect(screen.queryByText("去设置")).toBeNull();
  const link = screen.getByRole("link", { name: APPROVED_WIN });
  expect(link.textContent).toBe(APPROVED_WIN);
  fireEvent.click(link);
  expect(onOriginal).toHaveBeenCalledTimes(1);
});

it("shows the unconfigured sentence as plain status text between the empty copy and the original link", () => {
  setAgent("Windows");
  render(
    <ViewModeEmpty degrade={APPROVED_DEGRADE} onOriginal={() => undefined} />,
  );
  const region = emptyRegion();
  const copy = region.querySelector("[data-slot='view-mode-empty-copy']");
  const degrade = region.querySelector("[data-slot='view-mode-empty-degrade']");
  const link = region.querySelector("a");
  if (
    !(copy instanceof HTMLElement) ||
    !(degrade instanceof HTMLElement) ||
    !(link instanceof HTMLAnchorElement)
  ) {
    throw new Error("empty order");
  }
  expect(degrade.textContent).toBe(APPROVED_DEGRADE);
  expect(screen.queryByText(OLD_DEGRADE)).toBeNull();
  expect(degrade.getAttribute("role")).toBe("status");
  expect(degrade.querySelector("a, button")).toBeNull();
  expect(degrade.closest("a, button")).toBeNull();
  expect(
    copy.compareDocumentPosition(degrade) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  expect(
    degrade.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  expect(screen.queryByRole("link", { name: APPROVED_DEGRADE })).toBeNull();
  expect(screen.queryByRole("button", { name: "开始翻译" })).toBeNull();
  expect(screen.queryByText("去设置")).toBeNull();
});

it("uses the approved mac link sentence", () => {
  setAgent("Mac");
  render(<ViewModeEmpty onOriginal={() => undefined} />);
  const region = emptyRegion();
  expect(copyText(region)).toBe(APPROVED_EMPTY);
  expect(screen.queryByText(OLD_EMPTY)).toBeNull();
  const link = screen.getByRole("link", { name: APPROVED_MAC });
  expect(link.textContent).toBe(APPROVED_MAC);
  expect(screen.queryByRole("link", { name: APPROVED_WIN })).toBeNull();
});

it("places 去设置 after the degrade sentence only while that sentence is shown", () => {
  const onOpenSettings = vi.fn();
  const { rerender } = render(
    <ViewModeEmpty
      onOriginal={() => undefined}
      degrade={APPROVED_DEGRADE}
      onOpenSettings={onOpenSettings}
    />,
  );
  const region = emptyRegion();
  const degrade = region.querySelector("[data-slot='view-mode-empty-degrade']");
  const settings = screen.getByRole("link", { name: "去设置" });
  const original = region.querySelector("[data-view-mode-return]");
  expect(degrade?.textContent).toBe(APPROVED_DEGRADE);
  expect(screen.queryByText(OLD_DEGRADE)).toBeNull();
  expect(settings.closest("button")).toBeNull();
  expect(degrade?.querySelector("a, button")).toBeNull();
  if (degrade === null || original === null) {
    throw new Error("order");
  }
  expect(follows(degrade, settings)).toBe(true);
  expect(follows(settings, original)).toBe(true);
  fireEvent.click(settings);
  expect(onOpenSettings).toHaveBeenCalledTimes(1);
  rerender(
    <ViewModeEmpty
      onOriginal={() => undefined}
      degrade=""
      onOpenSettings={onOpenSettings}
    />,
  );
  expect(screen.queryByRole("link", { name: "去设置" })).toBeNull();
  expect(screen.getByText(APPROVED_EMPTY)).toBeTruthy();
});

function follows(before: Node, after: Node): boolean {
  return (
    (before.compareDocumentPosition(after) &
      Node.DOCUMENT_POSITION_FOLLOWING) !==
    0
  );
}

function copyText(region: HTMLElement): string | null | undefined {
  return region.querySelector("[data-slot='view-mode-empty-copy']")
    ?.textContent;
}

function emptyRegion(): HTMLElement {
  const node = document.querySelector(".oi-reader-view-empty");
  if (!(node instanceof HTMLElement)) {
    throw new Error("empty");
  }
  return node;
}

function setAgent(value: string): void {
  const host = window as Window & {
    happyDOM?: { settings: { navigator: { userAgent: string } } };
  };
  if (host.happyDOM !== undefined) {
    host.happyDOM.settings.navigator.userAgent = value;
  }
  Object.defineProperty(navigator, "userAgent", {
    configurable: true,
    get: () => value,
  });
}
