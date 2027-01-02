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

const originalWidth = window.innerWidth;
const originalHeight = window.innerHeight;

afterEach(() => {
  setViewport(originalWidth, originalHeight);
  cleanup();
});

it("does not inject inline style tags into the reader chrome", async () => {
  render(<Host />);
  expect(await screen.findByText("第 1 / 3 页")).toBeTruthy();
  const reader = document.querySelector(".oi-reader");
  expect(reader?.querySelector("style")).toBeNull();
});

it("keeps the short-window sidebar as a column with a scrollable body", async () => {
  setViewport(1192, 355);
  render(<Host />);
  expect(await screen.findByText("第 1 / 3 页")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: SIDEBAR_TOGGLE_LABEL }));
  const side = document.querySelector(".oi-reader-side");
  expect(side).toBeTruthy();
  expect(side?.classList.contains("oi-reader-side")).toBe(true);
  expect(side?.querySelector(".oi-reader-side-tabs")).toBeTruthy();
  expect(side?.querySelector(".oi-reader-side-body")).toBeTruthy();
  expect(screen.getByRole("tab", { name: NOTES_TAB_LABEL })).toBeTruthy();
  expect(screen.getByRole("tab", { name: QA_TAB_LABEL })).toBeTruthy();
  expect(screen.getByRole("tab", { name: TERMS_TAB_LABEL })).toBeTruthy();
  const toolbar = document.querySelector(".oi-reader-selection-toolbar");
  expect(toolbar).toBeNull();
});

it("places the selection toolbar with fixed coordinates inside the viewport", async () => {
  setViewport(1192, 355);
  render(<Host onWriteNote={() => undefined} />);
  expect(await screen.findByText("第 1 / 3 页")).toBeTruthy();
  const node = screen.getByText("Paper");
  const range = document.createRange();
  range.selectNodeContents(node);
  const selection = window.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);
  document.dispatchEvent(new Event("selectionchange"));
  const toolbar = await screen.findByRole("toolbar");
  expect(toolbar.classList.contains("oi-reader-selection-toolbar")).toBe(true);
  const top = Number.parseFloat(toolbar.style.top);
  const left = Number.parseFloat(toolbar.style.left);
  expect(top).toBeGreaterThanOrEqual(8);
  expect(left).toBeGreaterThanOrEqual(8);
  expect(top).toBeLessThanOrEqual(355);
  expect(left).toBeLessThanOrEqual(1192);
});

function Host(props: { readonly onWriteNote?: () => void }): ReactElement {
  const [open, setOpen] = useState(false);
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
      notes={<p>笔记面板</p>}
      qa={<p>问答面板</p>}
      terms={<p>术语面板</p>}
      onWriteNote={props.onWriteNote}
    />
  );
}

function setViewport(width: number, height: number): void {
  Object.defineProperty(window, "innerWidth", {
    configurable: true,
    writable: true,
    value: width,
  });
  Object.defineProperty(window, "innerHeight", {
    configurable: true,
    writable: true,
    value: height,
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
