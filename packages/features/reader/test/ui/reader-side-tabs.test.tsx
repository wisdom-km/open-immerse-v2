// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState, type ReactElement } from "react";
import { afterEach, expect, it } from "vitest";

import {
  NOTES_TAB_LABEL,
  QA_TAB_LABEL,
  SIDEBAR_TOGGLE_LABEL,
  TERMS_TAB_LABEL,
} from "../../src/ui/copy.js";
import type { ReaderClient } from "../../src/ui/reader-client.js";
import { ReaderScreen } from "../../src/ui/reader-screen.js";
import type { ReaderSideHandle } from "../../src/ui/use-reader-side.js";

const originalWidth = window.innerWidth;

afterEach(() => {
  setViewport(originalWidth);
  cleanup();
});

it("shows three native tabs and switches with arrows and aria-selected", async () => {
  render(<SideHost />);
  expect(await screen.findByText("第 1 / 3 页")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: SIDEBAR_TOGGLE_LABEL }));
  const notes = screen.getByRole("tab", { name: NOTES_TAB_LABEL });
  const qa = screen.getByRole("tab", { name: QA_TAB_LABEL });
  const terms = screen.getByRole("tab", { name: TERMS_TAB_LABEL });
  expect(notes.getAttribute("aria-selected")).toBe("true");
  expect(qa.getAttribute("aria-selected")).toBe("false");
  expect(screen.getByText("笔记面板")).toBeTruthy();
  expect(screen.queryByText("问答面板")).toBeNull();
  fireEvent.keyDown(screen.getByRole("tablist"), { key: "ArrowRight" });
  expect(qa.getAttribute("aria-selected")).toBe("true");
  expect(notes.getAttribute("aria-selected")).toBe("false");
  expect(screen.getByText("问答面板")).toBeTruthy();
  fireEvent.keyDown(screen.getByRole("tablist"), { key: "ArrowRight" });
  expect(terms.getAttribute("aria-selected")).toBe("true");
  fireEvent.keyDown(screen.getByRole("tablist"), { key: "ArrowLeft" });
  expect(qa.getAttribute("aria-selected")).toBe("true");
});

it("remembers the last panel and defaults the first open to notes", async () => {
  render(<SideHost />);
  expect(await screen.findByText("第 1 / 3 页")).toBeTruthy();
  const toggle = screen.getByRole("button", { name: SIDEBAR_TOGGLE_LABEL });
  expect(toggle.getAttribute("aria-pressed")).toBe("false");
  fireEvent.click(toggle);
  expect(toggle.getAttribute("aria-pressed")).toBe("true");
  expect(
    screen
      .getByRole("tab", { name: NOTES_TAB_LABEL })
      .getAttribute("aria-selected"),
  ).toBe("true");
  fireEvent.click(screen.getByRole("tab", { name: QA_TAB_LABEL }));
  fireEvent.click(toggle);
  expect(toggle.getAttribute("aria-pressed")).toBe("false");
  fireEvent.click(toggle);
  expect(
    screen
      .getByRole("tab", { name: QA_TAB_LABEL })
      .getAttribute("aria-selected"),
  ).toBe("true");
  expect(screen.getByText("问答面板")).toBeTruthy();
});

it("opens a requested tab from the host handle without dead tabs", async () => {
  let side: ReaderSideHandle | undefined;
  render(
    <SideHost
      notes={false}
      onBindSide={(handle) => {
        side = handle;
      }}
    />,
  );
  expect(await screen.findByText("第 1 / 3 页")).toBeTruthy();
  expect(screen.queryByRole("tab", { name: NOTES_TAB_LABEL })).toBeNull();
  side?.open("qa");
  expect(await screen.findByRole("tab", { name: QA_TAB_LABEL })).toBeTruthy();
  expect(
    screen
      .getByRole("tab", { name: QA_TAB_LABEL })
      .getAttribute("aria-selected"),
  ).toBe("true");
  expect(screen.queryByRole("tab", { name: NOTES_TAB_LABEL })).toBeNull();
});

it("keeps a legacy sidebar without tabs when notes and qa are omitted", async () => {
  render(<SideHost notes={false} qa={false} terms={false} legacy />);
  expect(await screen.findByText("第 1 / 3 页")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: SIDEBAR_TOGGLE_LABEL }));
  expect(screen.queryByRole("tablist")).toBeNull();
  expect(screen.getByText("术语列表")).toBeTruthy();
});

it("covers the reading panes with a tabbed overlay below 1100px", async () => {
  setViewport(1024);
  render(<SideHost />);
  expect(await screen.findByText("第 1 / 3 页")).toBeTruthy();
  const toggle = screen.getByRole("button", { name: SIDEBAR_TOGGLE_LABEL });
  fireEvent.click(toggle);
  const side = document.querySelector(".oi-reader-side");
  expect(side).toBeTruthy();
  expect(side?.getAttribute("data-sidebar-mode")).toBe("overlay");
  expect(screen.getByRole("tab", { name: NOTES_TAB_LABEL })).toBeTruthy();
  expect(screen.getByRole("tab", { name: QA_TAB_LABEL })).toBeTruthy();
  expect(screen.getByRole("tab", { name: TERMS_TAB_LABEL })).toBeTruthy();
  fireEvent.keyDown(window, { key: "Escape" });
  expect(document.querySelector(".oi-reader-side")).toBeNull();
  expect(document.activeElement).toBe(toggle);
});

it("cycles F6 into the open tabbed sidebar as one region", async () => {
  setViewport(1280);
  render(<SideHost />);
  expect(await screen.findByText("第 1 / 3 页")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: SIDEBAR_TOGGLE_LABEL }));
  regionNode("toolbar").focus();
  fireEvent.keyDown(window, { key: "F6" });
  expect(region()).toBe("pdf");
  fireEvent.keyDown(window, { key: "F6" });
  expect(region()).toBe("sidebar");
  fireEvent.keyDown(window, { key: "F6", shiftKey: true });
  expect(region()).toBe("pdf");
});

function SideHost(props: {
  readonly notes?: boolean;
  readonly qa?: boolean;
  readonly terms?: boolean;
  readonly legacy?: boolean;
  readonly onBindSide?: (handle: ReaderSideHandle | undefined) => void;
}): ReactElement {
  const [open, setOpen] = useState(false);
  const notes = props.notes !== false;
  const qa = props.qa !== false;
  const terms = props.terms !== false;
  return (
    <ReaderScreen
      id="paper"
      title="Paper"
      client={client()}
      onLeave={() => undefined}
      sidebarOpen={open}
      onToggleSidebar={() => {
        setOpen((value) => !value);
      }}
      onBindSide={props.onBindSide}
      notes={notes ? <p>笔记面板</p> : undefined}
      qa={qa ? <p>问答面板</p> : undefined}
      terms={terms ? <p>术语面板</p> : undefined}
      sidebarContent={props.legacy === true ? <p>术语列表</p> : undefined}
    />
  );
}

function region(): string | null {
  const active = document.activeElement;
  if (!(active instanceof HTMLElement)) {
    return null;
  }
  return (
    active.getAttribute("data-reader-region") ??
    active
      .closest("[data-reader-region]")
      ?.getAttribute("data-reader-region") ??
    null
  );
}

function regionNode(id: string): HTMLElement {
  const node = document.querySelector(`[data-reader-region="${id}"]`);
  if (!(node instanceof HTMLElement)) {
    throw new Error(id);
  }
  return node;
}

function setViewport(width: number): void {
  Object.defineProperty(window, "innerWidth", {
    configurable: true,
    writable: true,
    value: width,
  });
  window.dispatchEvent(new Event("resize"));
}

function client(): ReaderClient {
  return {
    openDocument() {
      return Promise.resolve({ ok: true as const });
    },
    bind(id) {
      return Promise.resolve({
        ok: true as const,
        id,
        assetId: "asset",
        generation: 1,
      });
    },
    readPage(id, generation) {
      return Promise.resolve({
        ok: true as const,
        id,
        generation,
        progressPage: 1,
      });
    },
    writePage() {
      return Promise.resolve();
    },
    revoke() {
      return Promise.resolve();
    },
    readParseCapabilities() {
      return Promise.resolve({
        ok: true as const,
        state: "configured" as const,
      });
    },
    openPdf() {
      return Promise.resolve({
        pageCount: 3,
        paint: () => Promise.resolve(),
        cancel: () => undefined,
        close: () => Promise.resolve(),
      });
    },
  };
}
