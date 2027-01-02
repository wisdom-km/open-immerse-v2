// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState, type ReactElement } from "react";
import { afterEach, expect, it, vi } from "vitest";

import {
  ASK_AI_LABEL,
  COPY_LABEL,
  NOTES_TAB_LABEL,
  QA_TAB_LABEL,
  SIDEBAR_TOGGLE_LABEL,
  WRITE_NOTE_LABEL,
} from "../../src/ui/copy.js";
import type { ReaderClient } from "../../src/ui/reader-client.js";
import type { ReaderSelection } from "../../src/ui/reader-selection.js";
import { ReaderScreen } from "../../src/ui/reader-screen.js";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("renders selection actions only for provided capabilities", async () => {
  const onWriteNote = vi.fn();
  render(<Host onWriteNote={onWriteNote} />);
  expect(await screen.findByText("第 1 / 3 页")).toBeTruthy();
  selectText("Paper");
  expect(await screen.findByRole("toolbar")).toBeTruthy();
  expect(screen.getByRole("button", { name: WRITE_NOTE_LABEL })).toBeTruthy();
  expect(screen.queryByRole("button", { name: ASK_AI_LABEL })).toBeNull();
  expect(screen.getByRole("button", { name: COPY_LABEL })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: WRITE_NOTE_LABEL }));
  expect(onWriteNote).toHaveBeenCalled();
  expect(
    screen
      .getByRole("tab", { name: NOTES_TAB_LABEL })
      .getAttribute("aria-selected"),
  ).toBe("true");
});

it("does not render a dead ask button when the host omitted the callback", async () => {
  render(<Host />);
  expect(await screen.findByText("第 1 / 3 页")).toBeTruthy();
  selectText("Paper");
  expect(await screen.findByRole("button", { name: COPY_LABEL })).toBeTruthy();
  expect(screen.queryByRole("button", { name: WRITE_NOTE_LABEL })).toBeNull();
  expect(screen.queryByRole("button", { name: ASK_AI_LABEL })).toBeNull();
});

it("opens notes or qa from Mod+Shift+N and Mod+Shift+A", async () => {
  const onWriteNote = vi.fn();
  const onAskAi = vi.fn();
  render(<Host onWriteNote={onWriteNote} onAskAi={onAskAi} />);
  expect(await screen.findByText("第 1 / 3 页")).toBeTruthy();
  selectText("Paper");
  expect(await screen.findByRole("toolbar")).toBeTruthy();
  fireEvent.keyDown(window, { key: "N", ctrlKey: true, shiftKey: true });
  expect(onWriteNote).toHaveBeenCalled();
  expect(
    screen
      .getByRole("tab", { name: NOTES_TAB_LABEL })
      .getAttribute("aria-selected"),
  ).toBe("true");
  fireEvent.keyDown(window, { key: "A", metaKey: true, shiftKey: true });
  expect(onAskAi).toHaveBeenCalled();
  expect(
    screen
      .getByRole("tab", { name: QA_TAB_LABEL })
      .getAttribute("aria-selected"),
  ).toBe("true");
});

it("dismisses the selection toolbar on Escape before closing the sidebar", async () => {
  render(<Host onWriteNote={() => undefined} />);
  expect(await screen.findByText("第 1 / 3 页")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: SIDEBAR_TOGGLE_LABEL }));
  selectText("Paper");
  expect(await screen.findByRole("toolbar")).toBeTruthy();
  fireEvent.keyDown(window, { key: "Escape" });
  expect(screen.queryByRole("toolbar")).toBeNull();
  expect(document.querySelector(".oi-reader-side")).toBeTruthy();
  fireEvent.keyDown(window, { key: "Escape" });
  expect(document.querySelector(".oi-reader-side")).toBeNull();
  expect(document.activeElement).toBe(
    screen.getByRole("button", { name: SIDEBAR_TOGGLE_LABEL }),
  );
});

it("returns from sidebar detail on Escape before closing the sidebar", async () => {
  render(<Host termsDetail />);
  expect(await screen.findByText("第 1 / 3 页")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: SIDEBAR_TOGGLE_LABEL }));
  fireEvent.click(screen.getByRole("tab", { name: "术语" }));
  expect(screen.getByRole("button", { name: "全部术语" })).toBeTruthy();
  fireEvent.keyDown(window, { key: "Escape" });
  expect(screen.queryByRole("button", { name: "全部术语" })).toBeNull();
  expect(document.querySelector(".oi-reader-side")).toBeTruthy();
  fireEvent.keyDown(window, { key: "Escape" });
  expect(document.querySelector(".oi-reader-side")).toBeNull();
  expect(document.activeElement).toBe(
    screen.getByRole("button", { name: SIDEBAR_TOGGLE_LABEL }),
  );
});

it("keeps selection toolbar buttons in the tab order", async () => {
  render(<Host onWriteNote={() => undefined} onAskAi={() => undefined} />);
  expect(await screen.findByText("第 1 / 3 页")).toBeTruthy();
  selectText("Paper");
  const toolbar = await screen.findByRole("toolbar");
  const buttons = toolbar.querySelectorAll("button");
  expect(buttons).toHaveLength(3);
  for (const button of buttons) {
    expect(button.tabIndex).toBeGreaterThanOrEqual(0);
  }
});

function Host(props: {
  readonly onWriteNote?: (selection: ReaderSelection) => void;
  readonly onAskAi?: (selection: ReaderSelection) => void;
  readonly termsDetail?: boolean;
}): ReactElement {
  const [open, setOpen] = useState(false);
  const [detail, setDetail] = useState(props.termsDetail === true);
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
      terms={
        detail ? (
          <button
            type="button"
            onClick={() => {
              setDetail(false);
            }}
          >
            全部术语
          </button>
        ) : (
          <p>术语面板</p>
        )
      }
      onWriteNote={props.onWriteNote}
      onAskAi={props.onAskAi}
    />
  );
}

function selectText(text: string): void {
  const node = screen.getByText(text);
  const range = document.createRange();
  range.selectNodeContents(node);
  const selection = window.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);
  document.dispatchEvent(new Event("selectionchange"));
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
