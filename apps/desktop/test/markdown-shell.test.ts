// @vitest-environment happy-dom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { createElement } from "react";
import { afterEach, beforeEach, expect, it } from "vitest";

import {
  openFileEvent,
  openSettingsEvent,
  returnLibraryEvent,
  viewTermsEvent,
} from "../src/renderer/shell-events.js";
import { Shell } from "../src/renderer/shell.js";

type Call = {
  readonly channel: string;
  readonly payload: unknown;
};

const recentNotes = {
  recentId: "recent-notes",
  fileName: "notes.md",
  folderName: "drafts",
  missing: false,
};

afterEach(() => {
  cleanup();
});

beforeEach(() => {
  installOi();
});

it("passes listRecent results to the library markdown group", async () => {
  const calls = installOi();
  render(createElement(Shell));
  expect(
    await screen.findByRole("heading", { name: "最近本地 Markdown" }),
  ).toBeTruthy();
  expect(screen.getByText("notes.md")).toBeTruthy();
  expect(calls.some((call) => call.channel === "markdown.listRecent")).toBe(
    true,
  );
  assertNoFileUrl();
});

it("opens a recent markdown file into the ready reader", async () => {
  installOi();
  render(createElement(Shell));
  fireEvent.click(await screen.findByText("notes.md"));
  expect(await screen.findByRole("heading", { name: "notes.md" })).toBeTruthy();
  expect(screen.getByText("Hello")).toBeTruthy();
  expect(document.querySelector(".oi-md-shell")).toBeTruthy();
  expect(document.querySelector(".library")?.closest("[inert]")).toBeTruthy();
  assertNoFileUrl();
});

it("shows each markdown open-error sentence for the four failure codes", async () => {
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
    installOi({ openCode: code });
    render(createElement(Shell));
    fireEvent.click(await screen.findByText("notes.md"));
    expect(await screen.findByText(copy[code])).toBeTruthy();
    const back = screen.getAllByRole("button", { name: "返回文献库" })[0];
    expect(back).toBeTruthy();
    if (back !== undefined) {
      fireEvent.click(back);
    }
    await screen.findByRole("heading", { name: "最近" });
  }
});

it("removes a recent markdown item and reveals it in the folder", async () => {
  const calls = installOi();
  render(createElement(Shell));
  await screen.findByText("notes.md");
  fireEvent.click(screen.getByRole("button", { name: "更多操作" }));
  fireEvent.click(screen.getByRole("menuitem", { name: "从列表移除" }));
  await waitFor(() => {
    expect(calls.some((call) => call.channel === "markdown.removeRecent")).toBe(
      true,
    );
  });
  expect(
    calls.filter((call) => call.channel === "markdown.listRecent").length,
  ).toBeGreaterThan(1);
  fireEvent.click(screen.getByRole("button", { name: "更多操作" }));
  fireEvent.click(screen.getByRole("menuitem", { name: "在文件管理器中显示" }));
  await waitFor(() => {
    expect(
      calls.some((call) => call.channel === "markdown.revealRecentInFolder"),
    ).toBe(true);
  });
});

it("returns to the library from the reader button and the menu event", async () => {
  const calls = installOi();
  render(createElement(Shell));
  fireEvent.click(await screen.findByText("notes.md"));
  await screen.findByRole("heading", { name: "notes.md" });
  fireEvent.click(screen.getByRole("button", { name: "返回文献库" }));
  await screen.findByRole("heading", { name: "最近" });
  expect(document.querySelector(".library")?.closest("[inert]")).toBeNull();
  expect(document.activeElement).toBe(document.querySelector(".library"));
  expect(calls.some((call) => call.channel === "markdown.close")).toBe(true);
  expect(
    calls.filter((call) => call.channel === "markdown.onFileEvent.stop").length,
  ).toBeGreaterThan(0);

  fireEvent.click(await screen.findByText("notes.md"));
  await screen.findByRole("heading", { name: "notes.md" });
  window.dispatchEvent(new Event(returnLibraryEvent));
  await screen.findByRole("heading", { name: "最近" });
  expect(
    calls.filter((call) => call.channel === "markdown.close").length,
  ).toBeGreaterThan(1);
});

it("does not open the terms sidebar from the markdown reader", async () => {
  installOi();
  render(createElement(Shell));
  fireEvent.click(await screen.findByText("notes.md"));
  await screen.findByRole("heading", { name: "notes.md" });
  expect(screen.queryByRole("button", { name: "术语" })).toBeNull();
  window.dispatchEvent(new Event(viewTermsEvent));
  expect(screen.queryByRole("complementary", { name: "侧栏" })).toBeNull();
});

it("reports view-menu none while a Markdown file is open", async () => {
  const modes: string[] = [];
  installOi();
  const host = window as unknown as {
    oi: {
      shell?: {
        reportViewMenu: (input: {
          readonly op: string;
          readonly mode?: string;
        }) => Promise<{ ok: true; value: { epoch: number } }>;
      };
    };
  };
  host.oi.shell = {
    reportViewMenu(input) {
      if (input.op === "submit" && input.mode !== undefined) {
        modes.push(input.mode);
      }
      return Promise.resolve({ ok: true as const, value: { epoch: 1 } });
    },
  };
  render(createElement(Shell));
  fireEvent.click(await screen.findByText("notes.md"));
  await screen.findByRole("heading", { name: "notes.md" });
  await waitFor(() => {
    expect(modes.at(-1)).toBe("none");
  });
});

it("hides the markdown reader and blocks open-file while settings are open", async () => {
  const calls = installOi();
  render(createElement(Shell));
  fireEvent.click(await screen.findByText("notes.md"));
  await screen.findByRole("heading", { name: "notes.md" });
  window.dispatchEvent(new Event(openSettingsEvent));
  const reader = screen.getByRole("heading", {
    name: "notes.md",
    hidden: true,
  });
  expect(reader.closest("[hidden]")).toBeTruthy();
  expect(reader.closest("[inert]")).toBeTruthy();
  const before = calls.filter(
    (call) => call.channel === "library.import",
  ).length;
  window.dispatchEvent(new Event(openFileEvent));
  expect(calls.filter((call) => call.channel === "library.import").length).toBe(
    before,
  );
});

function installOi(options?: { readonly openCode?: string }): Call[] {
  const calls: Call[] = [];
  Object.assign(window, {
    oi: {
      ingest: {
        openDocument: () =>
          Promise.resolve({ ok: true, value: { jobId: "job" } }),
      },
      library: {
        list: () =>
          Promise.resolve({
            ok: true,
            value: [
              {
                id: "paper",
                title: "Paper",
                addedAt: "2026-01-01",
                openedAt: null,
              },
            ],
          }),
        import: () => {
          calls.push({ channel: "library.import", payload: {} });
          return Promise.resolve({ ok: false, error: { code: "cancelled" } });
        },
        importDropped: () =>
          Promise.resolve({ ok: false, error: { code: "cancelled" } }),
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
          if (options?.openCode !== undefined) {
            return Promise.resolve({
              ok: false,
              error: { code: options.openCode },
            });
          }
          return Promise.resolve({ ok: true, value: opened("Hello", "rev-1") });
        },
        close: (input: { readonly fileId: string }) => {
          calls.push({ channel: "markdown.close", payload: input });
          return Promise.resolve({ ok: true, value: {} });
        },
        readFile: () =>
          Promise.resolve({ ok: true, value: opened("Hello", "rev-1") }),
        removeRecent: (input: { readonly recentId: string }) => {
          calls.push({ channel: "markdown.removeRecent", payload: input });
          return Promise.resolve({ ok: true, value: {} });
        },
        revealInFolder: (input: { readonly fileId: string }) => {
          calls.push({ channel: "markdown.revealInFolder", payload: input });
          return Promise.resolve({ ok: true, value: {} });
        },
        revealRecentInFolder: (input: { readonly recentId: string }) => {
          calls.push({
            channel: "markdown.revealRecentInFolder",
            payload: input,
          });
          return Promise.resolve({ ok: true, value: {} });
        },
        openExternal: (input: { readonly url: string }) => {
          calls.push({ channel: "markdown.openExternal", payload: input });
          return Promise.resolve({ ok: true, value: {} });
        },
        onFileEvent: () => {
          calls.push({ channel: "markdown.onFileEvent", payload: {} });
          return () => {
            calls.push({ channel: "markdown.onFileEvent.stop", payload: {} });
          };
        },
      },
    },
  });
  return calls;
}

function opened(text: string, revision: string) {
  return {
    source: { kind: "file" as const, fileId: "file-notes" },
    fileName: "notes.md",
    title: "Notes",
    truncated: false,
    links: [],
    doc: {
      fileId: "file-notes",
      revision,
      blockCount: 1,
      from: 0,
      outline: [],
      blocks: [
        {
          t: "paragraph",
          inline: [{ t: "text", v: text, src: { start: 0, end: text.length } }],
          src: { start: 0, end: text.length },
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
