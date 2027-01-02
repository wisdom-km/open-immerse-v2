// @vitest-environment happy-dom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it } from "vitest";

import { notesEmptyHint } from "../../src/ui/copy.js";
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
      onSave={() => true}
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
      onSave={() => true}
      onDelete={() => undefined}
    />,
  );
  expect(screen.getByText("待重新定位")).toBeTruthy();
  expect(screen.getByText(/attention is all/)).toBeTruthy();
});

it("opens a native delete dialog with cancel focused and restores focus on Escape", async () => {
  render(
    <NotesPanel
      notes={[{ note: sampleNote(), bodyDoc: sampleDoc("对照笔记") }]}
      statusText=""
      onJumpToAnchor={() => undefined}
      onSave={() => true}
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
  await waitFor(() => {
    expect(document.activeElement).toBe(trigger);
  });
  expect(document.activeElement).not.toBe(document.body);
});

it("returns focus to the delete button when cancel is clicked", async () => {
  render(
    <NotesPanel
      notes={[{ note: sampleNote(), bodyDoc: sampleDoc("对照笔记") }]}
      statusText=""
      onJumpToAnchor={() => undefined}
      onSave={() => true}
      onDelete={() => undefined}
    />,
  );
  const trigger = screen.getByRole("button", { name: "删除笔记" });
  trigger.focus();
  fireEvent.click(trigger);
  fireEvent.click(screen.getByRole("button", { name: "取消" }));
  await waitFor(() => {
    expect(document.activeElement).toBe(trigger);
  });
});

it("moves focus to the neighboring note after a confirmed delete", async () => {
  const first = sampleNote();
  const second = sampleNote({
    id: "n2" as typeof first.id,
    quote: "second quote",
    body: "第二条",
  });
  const { rerender } = render(
    <NotesPanel
      notes={[
        { note: first, bodyDoc: sampleDoc("对照笔记") },
        { note: second, bodyDoc: sampleDoc("第二条") },
      ]}
      statusText=""
      onJumpToAnchor={() => undefined}
      onSave={() => true}
      onDelete={() => undefined}
    />,
  );
  const firstDelete = screen.getAllByRole("button", { name: "删除笔记" })[0];
  expect(firstDelete).toBeDefined();
  if (firstDelete === undefined) {
    return;
  }
  fireEvent.click(firstDelete);
  fireEvent.click(
    screen
      .getByRole("dialog")
      .querySelectorAll("button")[1] as HTMLButtonElement,
  );
  rerender(
    <NotesPanel
      notes={[{ note: second, bodyDoc: sampleDoc("第二条") }]}
      statusText="已删除"
      onJumpToAnchor={() => undefined}
      onSave={() => true}
      onDelete={() => undefined}
    />,
  );
  await waitFor(() => {
    expect(document.activeElement).toBe(
      document.querySelector('[data-note-id="n2"]'),
    );
  });
  expect(document.activeElement).not.toBe(document.body);
});

it("keeps the draft and editing state when save fails", async () => {
  render(
    <NotesPanel
      notes={[{ note: sampleNote(), bodyDoc: sampleDoc("对照笔记") }]}
      statusText=""
      onJumpToAnchor={() => undefined}
      onSave={() => false}
      onDelete={() => undefined}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "编辑笔记" }));
  const area = screen.getByRole("textbox", { name: "笔记正文" });
  fireEvent.change(area, { target: { value: "未保存草稿" } });
  fireEvent.click(screen.getByRole("button", { name: "保存笔记" }));
  await waitFor(() => {
    expect(screen.getByRole("status").textContent).toBe("保存失败");
  });
  expect(screen.getByRole("textbox", { name: "笔记正文" })).toHaveProperty(
    "value",
    "未保存草稿",
  );
});

it("announces save and failure with role=status", () => {
  const { rerender } = render(
    <NotesPanel
      notes={[{ note: sampleNote(), bodyDoc: sampleDoc("对照笔记") }]}
      statusText="已保存"
      onJumpToAnchor={() => undefined}
      onSave={() => true}
      onDelete={() => undefined}
    />,
  );
  expect(screen.getByRole("status").textContent).toBe("已保存");
  rerender(
    <NotesPanel
      notes={[{ note: sampleNote(), bodyDoc: sampleDoc("对照笔记") }]}
      statusText="保存失败"
      onJumpToAnchor={() => undefined}
      onSave={() => true}
      onDelete={() => undefined}
    />,
  );
  expect(screen.getByRole("status").textContent).toBe("保存失败");
});

it("shows a localized empty hint without the raw Mod token", () => {
  render(
    <NotesPanel
      notes={[]}
      statusText=""
      onJumpToAnchor={() => undefined}
      onSave={() => true}
      onDelete={() => undefined}
    />,
  );
  expect(screen.getByText(notesEmptyHint())).toBeTruthy();
  expect(document.body.textContent).not.toContain("Mod+Shift+N");
});

it("keeps forced-colors rules and a 340px independently scrolling panel", () => {
  render(
    <NotesPanel
      notes={[{ note: sampleNote(), bodyDoc: sampleDoc("对照笔记") }]}
      statusText=""
      onJumpToAnchor={() => undefined}
      onSave={() => true}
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
