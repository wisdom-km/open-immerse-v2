// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";

import { NotesPanel } from "../../src/ui/notes-panel.js";
import { sampleDoc, sampleNote } from "../support/note-fixture.js";

afterEach(() => {
  cleanup();
});

it("renders MarkdownView, quote and jump callback", () => {
  const jumps: number[] = [];
  render(
    <NotesPanel
      notes={[{ note: sampleNote(), bodyDoc: sampleDoc("对照笔记") }]}
      statusText=""
      onJumpToAnchor={(anchor) => {
        jumps.push(anchor.page);
      }}
      onSave={() => undefined}
      onDelete={() => undefined}
    />,
  );
  expect(screen.getByText("对照笔记")).toBeTruthy();
  expect(screen.getByText(/attention is all/)).toBeTruthy();
  expect(document.querySelector("[data-markdown-view]")).not.toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /跳到出处/ }));
  expect(jumps).toEqual([1]);
});

it("AC-08 shows 待重新定位 as text and keeps the original quote", () => {
  render(
    <NotesPanel
      notes={[
        {
          note: sampleNote({ anchorStatus: "needs_reanchor" }),
          bodyDoc: sampleDoc("对照笔记"),
        },
      ]}
      statusText=""
      onJumpToAnchor={() => undefined}
      onSave={() => undefined}
      onDelete={() => undefined}
    />,
  );
  expect(screen.getByText("待重新定位")).toBeTruthy();
  expect(screen.getByText(/attention is all/)).toBeTruthy();
});

it("opens a native delete dialog with cancel focused and restores focus on Escape", () => {
  render(
    <NotesPanel
      notes={[{ note: sampleNote(), bodyDoc: sampleDoc("对照笔记") }]}
      statusText=""
      onJumpToAnchor={() => undefined}
      onSave={() => undefined}
      onDelete={() => undefined}
    />,
  );
  const trigger = screen.getByRole("button", { name: "删除笔记" });
  trigger.focus();
  fireEvent.click(trigger);
  const dialog = document.querySelector("dialog");
  expect(dialog).not.toBeNull();
  expect(screen.getByRole("heading", { name: "删除笔记" })).toBeTruthy();
  expect(document.activeElement).toBe(
    screen.getByRole("button", { name: "取消" }),
  );
  fireEvent(
    dialog as HTMLDialogElement,
    new Event("cancel", { cancelable: true }),
  );
  expect(document.activeElement).toBe(trigger);
});

it("announces save and failure with role=status", () => {
  const { rerender } = render(
    <NotesPanel
      notes={[{ note: sampleNote(), bodyDoc: sampleDoc("对照笔记") }]}
      statusText="已保存"
      onJumpToAnchor={() => undefined}
      onSave={() => undefined}
      onDelete={() => undefined}
    />,
  );
  expect(screen.getByRole("status").textContent).toBe("已保存");
  rerender(
    <NotesPanel
      notes={[{ note: sampleNote(), bodyDoc: sampleDoc("对照笔记") }]}
      statusText="保存失败"
      onJumpToAnchor={() => undefined}
      onSave={() => undefined}
      onDelete={() => undefined}
    />,
  );
  expect(screen.getByRole("status").textContent).toBe("保存失败");
});

it("keeps forced-colors rules and a 340px independently scrolling panel", () => {
  render(
    <NotesPanel
      notes={[{ note: sampleNote(), bodyDoc: sampleDoc("对照笔记") }]}
      statusText=""
      onJumpToAnchor={() => undefined}
      onSave={() => undefined}
      onDelete={() => undefined}
    />,
  );
  const css = document.querySelector("style")?.textContent ?? "";
  expect(css).toContain("forced-colors: active");
  expect(css).toContain("CanvasText");
  expect(css).toContain("width: 340px");
  expect(css).toContain("overflow: auto");
  const panel = document.querySelector("[data-notes-panel]");
  expect(panel).not.toBeNull();
});
