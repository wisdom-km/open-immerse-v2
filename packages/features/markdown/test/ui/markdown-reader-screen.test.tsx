// @vitest-environment happy-dom
import type {
  MdBlock,
  MdDocumentWindow,
  MdHeading,
  ResolvedLink,
  SourceSpan,
} from "@oi/contracts";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import {
  BACK_LABEL,
  CANCEL_LABEL,
  EMPTY_FILE,
  EXTERNAL_LINK_DIALOG_LABEL,
  FILE_MISSING_BANNER,
  MORE_ACTIONS_LABEL,
  OPEN_IN_BROWSER_LABEL,
  OUTLINE_LABEL,
  READONLY_MARK,
  RELOADED_HINT,
  REVEAL_IN_FOLDER_LABEL,
  TRUNCATED_HINT,
} from "../../src/ui/markdown-copy.js";
import { markdownOpenErrorCopy } from "../../src/ui/markdown-open-error-copy.js";
import { MarkdownReaderScreen } from "../../src/ui/markdown-reader-screen.js";
import type { MarkdownReaderView } from "../../src/ui/markdown-reader-view.js";

afterEach(() => {
  cleanup();
});

const span: SourceSpan = { start: 0, end: 1 };

it("shows each locked open-error sentence and a back button", () => {
  const codes = [
    "not_found",
    "permission_denied",
    "decode_failed",
    "too_large",
  ] as const;
  for (const code of codes) {
    const { unmount } = renderScreen({ kind: "error", code });
    expect(screen.getByText(markdownOpenErrorCopy(code))).toBeTruthy();
    expect(screen.getAllByRole("button", { name: BACK_LABEL }).length).toBe(2);
    unmount();
  }
});

it("shows empty, truncated, reloaded, and missing copy from props", () => {
  renderScreen(
    readyView({
      blockCount: 0,
      blocks: [],
      truncated: true,
      reloaded: true,
      fileMissing: true,
    }),
  );
  expect(screen.getByText(EMPTY_FILE)).toBeTruthy();
  expect(screen.getByText(TRUNCATED_HINT)).toBeTruthy();
  expect(screen.getAllByRole("status").map((node) => node.textContent)).toEqual(
    [FILE_MISSING_BANNER, RELOADED_HINT],
  );
  expect(screen.getByText(FILE_MISSING_BANNER).getAttribute("role")).toBe(
    "status",
  );
});

it("renders the file name, readonly mark, and document body", () => {
  renderScreen(readyView());
  expect(screen.getByRole("heading", { name: "note.md" })).toBeTruthy();
  expect(screen.getByText(READONLY_MARK)).toBeTruthy();
  expect(screen.getByRole("heading", { name: "Intro" })).toBeTruthy();
  expect(screen.getByText("Hello")).toBeTruthy();
  expect(containerClass(document.body, "oi-md-reader")).toBeTruthy();
  expect(containerClass(document.body, "oi-md-reader-column")).toBeTruthy();
  expect(containerClass(document.body, "oi-md-reader-main")).toBeTruthy();
});

it("scrolls to the heading id when an outline item is clicked", () => {
  const scrollIntoView = vi.fn();
  HTMLElement.prototype.scrollIntoView = scrollIntoView;
  renderScreen(readyView());
  fireEvent.click(screen.getByRole("button", { name: "Intro" }));
  expect(scrollIntoView).toHaveBeenCalled();
});

it("opens S-E for an external link and keeps inactive links display-only", () => {
  const onOpenExternal = vi.fn();
  renderScreen(readyView(), { onOpenExternal });
  fireEvent.click(screen.getByText("relative note"));
  expect(screen.queryByRole("dialog")).toBeNull();
  fireEvent.click(screen.getByText("anchor"));
  expect(screen.queryByRole("dialog")).toBeNull();
  fireEvent.click(screen.getByText("site"));
  const dialog = screen.getByRole("dialog", {
    name: EXTERNAL_LINK_DIALOG_LABEL,
  });
  expect(dialog.getAttribute("aria-label")).toBe(EXTERNAL_LINK_DIALOG_LABEL);
  const describedBy = dialog.getAttribute("aria-describedby");
  expect(describedBy).toBeTruthy();
  expect(document.getElementById(describedBy ?? "")?.textContent).toContain(
    "https://example.test/paper",
  );
  expect(dialog.textContent).toContain("https://example.test/paper");
  const buttons = within(dialog).getAllByRole("button");
  expect(buttons.map((button) => button.textContent)).toEqual([
    CANCEL_LABEL,
    OPEN_IN_BROWSER_LABEL,
  ]);
  expect(document.activeElement).toBe(
    within(dialog).getByRole("button", { name: CANCEL_LABEL }),
  );
  fireEvent.click(
    within(dialog).getByRole("button", { name: OPEN_IN_BROWSER_LABEL }),
  );
  expect(onOpenExternal).toHaveBeenCalledWith("https://example.test/paper");
});

it("closes S-E on Escape and restores focus to the trigger", () => {
  renderScreen(readyView());
  const trigger = screen.getByText("site");
  fireEvent.click(trigger);
  expect(screen.getByRole("dialog")).toBeTruthy();
  fireEvent(
    screen.getByRole("dialog"),
    new Event("cancel", { cancelable: true }),
  );
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(document.activeElement).toBe(trigger);
});

it("lets Tab reach top-bar and dialog buttons", () => {
  renderScreen(readyView());
  const back = screen.getByRole("button", { name: BACK_LABEL });
  back.focus();
  expect(document.activeElement).toBe(back);
  const outline = screen.getByRole("button", { name: OUTLINE_LABEL });
  outline.focus();
  expect(document.activeElement).toBe(outline);
  fireEvent.click(screen.getByText("site"));
  const cancel = screen.getByRole("button", { name: CANCEL_LABEL });
  cancel.focus();
  expect(document.activeElement).toBe(cancel);
  const open = screen.getByRole("button", { name: OPEN_IN_BROWSER_LABEL });
  open.focus();
  expect(document.activeElement).toBe(open);
});

it("does not render file URLs or an edit entry", () => {
  const { container } = renderScreen(readyView());
  expect(container.innerHTML.includes("file://")).toBe(false);
  expect(screen.queryByRole("button", { name: "编辑" })).toBeNull();
  expect(screen.queryByRole("button", { name: "保存" })).toBeNull();
  const overflow = screen.getByText("⋯").closest("summary");
  expect(overflow?.getAttribute("aria-label")).toBe(MORE_ACTIONS_LABEL);
  expect(overflow?.getAttribute("title")).toBe(MORE_ACTIONS_LABEL);
  fireEvent.click(screen.getByText("⋯"));
  const reveal = screen.getByRole("button", { name: REVEAL_IN_FOLDER_LABEL });
  expect(reveal).toBeTruthy();
  fireEvent.click(reveal);
  expect(screen.getByText("⋯").closest("details")?.hasAttribute("open")).toBe(
    false,
  );
});

it("shows a skeleton while loading", () => {
  const { container } = renderScreen({ kind: "loading" });
  expect(container.querySelector("[aria-busy='true']")).toBeTruthy();
});

function containerClass(root: ParentNode, name: string): Element | null {
  return root.querySelector(`.${name}`);
}

function renderScreen(
  view: MarkdownReaderView,
  extras?: { readonly onOpenExternal?: (url: string) => void },
) {
  return render(
    <MarkdownReaderScreen
      view={view}
      onBack={() => undefined}
      onRevealInFolder={() => undefined}
      onOpenExternal={extras?.onOpenExternal ?? (() => undefined)}
    />,
  );
}

function readyView(
  overrides?: Partial<{
    readonly truncated: boolean;
    readonly reloaded: boolean;
    readonly fileMissing: boolean;
    readonly blockCount: number;
    readonly blocks: readonly MdBlock[];
  }>,
): MarkdownReaderView {
  const blocks = overrides?.blocks ?? sampleBlocks();
  return {
    kind: "ready",
    fileName: "note.md",
    title: "Intro",
    truncated: overrides?.truncated ?? false,
    reloaded: overrides?.reloaded ?? false,
    fileMissing: overrides?.fileMissing ?? false,
    links: sampleLinks(),
    doc: sampleDoc(blocks, overrides?.blockCount ?? blocks.length),
  };
}

function sampleDoc(
  blocks: readonly MdBlock[],
  blockCount: number,
): MdDocumentWindow {
  return {
    fileId: "file-1",
    revision: "rev-1",
    blockCount,
    outline: sampleOutline(),
    from: 0,
    blocks,
  };
}

function sampleOutline(): readonly MdHeading[] {
  return [{ id: "intro", level: 1, text: "Intro", src: span }];
}

function sampleBlocks(): readonly MdBlock[] {
  return [
    {
      t: "heading",
      id: "intro",
      level: 1,
      inline: [{ t: "text", v: "Intro", src: span }],
      src: span,
    },
    {
      t: "paragraph",
      inline: [
        { t: "text", v: "Hello ", src: span },
        {
          t: "link",
          destination: "https://example.test/paper",
          c: [{ t: "text", v: "site", src: span }],
          src: span,
        },
        { t: "text", v: " ", src: span },
        {
          t: "link",
          destination: "note.md",
          c: [{ t: "text", v: "relative note", src: span }],
          src: span,
        },
        { t: "text", v: " ", src: span },
        {
          t: "link",
          destination: "#intro",
          c: [{ t: "text", v: "anchor", src: span }],
          src: span,
        },
      ],
      src: span,
    },
  ];
}

function sampleLinks(): readonly ResolvedLink[] {
  return [
    {
      kind: "external",
      url: "https://example.test/paper",
      raw: "https://example.test/paper",
    },
    { kind: "inactive", raw: "note.md", reason: "relative" },
    { kind: "inactive", raw: "#intro", reason: "anchor" },
  ];
}
