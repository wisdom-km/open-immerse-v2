// @vitest-environment happy-dom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { createElement } from "react";
import { afterEach, expect, it } from "vitest";

import { Shell } from "../src/renderer/shell.js";

type Call = {
  readonly channel: string;
  readonly payload: unknown;
};

type FileListener = (event: {
  readonly change: "modified" | "deleted" | "renamed";
  readonly fileId: string;
  readonly revision?: string;
}) => void;

const recentNotes = {
  recentId: "recent-notes",
  fileName: "notes.md",
  folderName: "drafts",
  missing: false,
};

afterEach(() => {
  cleanup();
});

it("opens markdown from library import through listRecent and openFile", async () => {
  const session = installOi({
    importResult: { ok: true, value: { kind: "markdown" } },
  });
  render(createElement(Shell));
  await screen.findByText("notes.md");
  fireEvent.click(screen.getByRole("button", { name: "打开文件…" }));
  expect(await screen.findByRole("heading", { name: "notes.md" })).toBeTruthy();
  expect(session.calls.some((call) => call.channel === "library.import")).toBe(
    true,
  );
  expect(
    session.calls.filter((call) => call.channel === "markdown.listRecent")
      .length,
  ).toBeGreaterThan(1);
  expect(
    session.calls.some((call) => call.channel === "markdown.openFile"),
  ).toBe(true);
  assertNoFileUrl();
});

it("opens markdown from a dropped file through the same recent reopen path", async () => {
  installOi({
    dropResult: { ok: true, value: { kind: "markdown" } },
  });
  render(createElement(Shell));
  await screen.findByText("notes.md");
  const file = new File(["hello"], "notes.md", { type: "text/markdown" });
  const transfer = new DataTransfer();
  transfer.items.add(file);
  fireEvent.drop(window, { dataTransfer: transfer });
  expect(await screen.findByRole("heading", { name: "notes.md" })).toBeTruthy();
});

it("shows the four import failure codes in the markdown reader", async () => {
  const copy = {
    not_found: "找不到这个文件，可能已被移动或删除",
    permission_denied: "没有权限读取这个文件",
    decode_failed: "无法按 UTF-8 读取这个文件",
    too_large: "文件超过大小上限，无法打开",
  } as const;
  for (const code of [
    "not_found",
    "permission_denied",
    "decode_failed",
    "too_large",
  ] as const) {
    cleanup();
    installOi({
      importResult: { ok: false, error: { code } },
    });
    render(createElement(Shell));
    await screen.findByRole("heading", { name: "最近" });
    fireEvent.click(screen.getByRole("button", { name: "打开文件…" }));
    expect(await screen.findByText(copy[code])).toBeTruthy();
  }
});

it("stays in the library when import is cancelled or a pdf succeeds", async () => {
  installOi({
    importResult: { ok: false, error: { code: "cancelled" } },
  });
  const cancelled = render(createElement(Shell));
  await screen.findByRole("heading", { name: "最近" });
  fireEvent.click(screen.getByRole("button", { name: "打开文件…" }));
  await waitFor(() => {
    expect(screen.queryByRole("heading", { name: "notes.md" })).toBeNull();
  });
  cancelled.unmount();

  installOi({
    importResult: {
      ok: true,
      value: { duplicate: false, entry: { id: "paper" } },
    },
  });
  render(createElement(Shell));
  await screen.findByRole("heading", { name: "最近" });
  fireEvent.click(screen.getByRole("button", { name: "打开文件…" }));
  await screen.findByText("已加入文献库");
  expect(screen.queryByRole("heading", { name: "notes.md" })).toBeNull();
});

it("reloads after an external modify when the revision changes and keeps scroll", async () => {
  const session = installOi();
  render(createElement(Shell));
  fireEvent.click(await screen.findByText("notes.md"));
  await screen.findByText("Hello");
  const main = document.querySelector(".oi-md-reader-main");
  expect(main).toBeTruthy();
  if (main instanceof HTMLElement) {
    main.scrollTop = 48;
  }
  session.emit({
    change: "modified",
    fileId: "file-notes",
    revision: "rev-2",
  });
  expect(await screen.findByText("已重新载入")).toBeTruthy();
  expect(screen.getByText("Hello again")).toBeTruthy();
  expect(
    session.calls.some((call) => call.channel === "markdown.readFile"),
  ).toBe(true);
  const reloaded = document.querySelector(".oi-md-reader-main");
  expect(reloaded instanceof HTMLElement ? reloaded.scrollTop : -1).toBe(48);
});

it("does not replace the document when a modify keeps the same revision", async () => {
  const session = installOi({ readRevision: "rev-1", readText: "Hello again" });
  render(createElement(Shell));
  fireEvent.click(await screen.findByText("notes.md"));
  await screen.findByText("Hello");
  session.emit({
    change: "modified",
    fileId: "file-notes",
    revision: "rev-1",
  });
  await waitFor(() => {
    expect(
      session.calls.some((call) => call.channel === "markdown.readFile"),
    ).toBe(true);
  });
  expect(screen.getByText("Hello")).toBeTruthy();
  expect(screen.queryByText("已重新载入")).toBeNull();
  expect(screen.queryByText("Hello again")).toBeNull();
});

it("marks the file missing after delete or rename and keeps the last content", async () => {
  const session = installOi();
  render(createElement(Shell));
  fireEvent.click(await screen.findByText("notes.md"));
  await screen.findByText("Hello");
  session.emit({ change: "deleted", fileId: "file-notes" });
  expect(await screen.findByText("文件已被移动或删除")).toBeTruthy();
  expect(screen.getByText("Hello")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "返回文献库" }));
  await screen.findByRole("heading", { name: "最近" });

  fireEvent.click(await screen.findByText("notes.md"));
  await screen.findByText("Hello");
  session.emit({ change: "renamed", fileId: "file-notes" });
  expect(await screen.findByText("文件已被移动或删除")).toBeTruthy();
});

it("reveals the open file and opens an external link after confirm", async () => {
  const session = installOi({ withLink: true });
  render(createElement(Shell));
  fireEvent.click(await screen.findByText("notes.md"));
  await screen.findByRole("heading", { name: "notes.md" });
  fireEvent.click(screen.getByText("⋯", { selector: "summary" }));
  fireEvent.click(screen.getByRole("button", { name: "在文件管理器中显示" }));
  await waitFor(() => {
    expect(
      session.calls.some((call) => call.channel === "markdown.revealInFolder"),
    ).toBe(true);
  });
  fireEvent.click(screen.getByText("site"));
  fireEvent.click(screen.getByRole("button", { name: "在浏览器中打开" }));
  await waitFor(() => {
    expect(
      session.calls.some((call) => call.channel === "markdown.openExternal"),
    ).toBe(true);
  });
  assertNoFileUrl();
});

function installOi(options?: {
  readonly importResult?: unknown;
  readonly dropResult?: unknown;
  readonly readRevision?: string;
  readonly readText?: string;
  readonly withLink?: boolean;
}): { readonly calls: Call[]; readonly emit: FileListener } {
  const calls: Call[] = [];
  let listener: FileListener | undefined;
  Object.assign(window, {
    oi: {
      ingest: {
        openDocument: () =>
          Promise.resolve({ ok: true, value: { jobId: "job" } }),
      },
      library: {
        list: (input: { readonly view?: string }) =>
          Promise.resolve({
            ok: true,
            value:
              input.view === "all"
                ? [
                    {
                      id: "paper",
                      title: "Paper",
                      addedAt: "2026-01-01",
                      openedAt: null,
                    },
                  ]
                : [],
          }),
        import: () => {
          calls.push({ channel: "library.import", payload: {} });
          return Promise.resolve(
            options?.importResult ?? {
              ok: false,
              error: { code: "cancelled" },
            },
          );
        },
        importDropped: () => {
          calls.push({ channel: "library.importDropped", payload: {} });
          return Promise.resolve(
            options?.dropResult ?? { ok: false, error: { code: "cancelled" } },
          );
        },
        bindReadingAsset: () =>
          Promise.resolve({
            ok: true,
            value: { id: "paper", assetId: "asset", generation: 1 },
          }),
        getProgressPage: () =>
          Promise.resolve({
            ok: true,
            value: { id: "paper", generation: 1, progressPage: 1 },
          }),
        setProgressPage: () => Promise.resolve({ ok: true }),
        revokeReadingAsset: () => Promise.resolve({ ok: true }),
      },
      markdown: {
        listRecent: () => {
          calls.push({ channel: "markdown.listRecent", payload: {} });
          return Promise.resolve({ ok: true, value: [recentNotes] });
        },
        openFile: (input: { readonly recentId?: string }) => {
          calls.push({ channel: "markdown.openFile", payload: input });
          return Promise.resolve({
            ok: true,
            value: opened("Hello", "rev-1", options?.withLink === true),
          });
        },
        close: (input: { readonly fileId: string }) => {
          calls.push({ channel: "markdown.close", payload: input });
          return Promise.resolve({ ok: true, value: {} });
        },
        readFile: () => {
          calls.push({ channel: "markdown.readFile", payload: {} });
          return Promise.resolve({
            ok: true,
            value: opened(
              options?.readText ?? "Hello again",
              options?.readRevision ?? "rev-2",
              options?.withLink === true,
            ),
          });
        },
        removeRecent: () => Promise.resolve({ ok: true, value: {} }),
        revealInFolder: (input: { readonly fileId: string }) => {
          calls.push({ channel: "markdown.revealInFolder", payload: input });
          return Promise.resolve({ ok: true, value: {} });
        },
        revealRecentInFolder: () => Promise.resolve({ ok: true, value: {} }),
        openExternal: (input: { readonly url: string }) => {
          calls.push({ channel: "markdown.openExternal", payload: input });
          return Promise.resolve({ ok: true, value: {} });
        },
        onFileEvent: (next: FileListener) => {
          listener = next;
          return () => {
            listener = undefined;
          };
        },
      },
    },
  });
  return {
    calls,
    emit(event) {
      listener?.(event);
    },
  };
}

function opened(text: string, revision: string, withLink: boolean) {
  const inline = withLink
    ? [
        { t: "text" as const, v: `${text} `, src: { start: 0, end: 1 } },
        {
          t: "link" as const,
          destination: "https://example.test/paper",
          c: [{ t: "text" as const, v: "site", src: { start: 0, end: 1 } }],
          src: { start: 0, end: 1 },
        },
      ]
    : [{ t: "text" as const, v: text, src: { start: 0, end: text.length } }];
  return {
    source: { kind: "file" as const, fileId: "file-notes" },
    fileName: "notes.md",
    title: "Notes",
    truncated: false,
    links: withLink
      ? [
          {
            kind: "external" as const,
            url: "https://example.test/paper",
            raw: "https://example.test/paper",
          },
        ]
      : [],
    doc: {
      fileId: "file-notes",
      revision,
      blockCount: 1,
      from: 0,
      outline: [],
      blocks: [
        {
          t: "paragraph",
          inline,
          src: { start: 0, end: 1 },
        },
      ],
    },
  };
}

function assertNoFileUrl(): void {
  expect(document.body.innerHTML).not.toContain("file://");
  expect(document.body.textContent).not.toMatch(
    /\/tmp\/|\/Users\/|[A-Za-z]:\\/,
  );
}
