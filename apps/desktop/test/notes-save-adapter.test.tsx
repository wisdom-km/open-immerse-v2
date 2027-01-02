// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createElement } from "react";
import { afterEach, expect, it } from "vitest";

import { ReaderNotesPane } from "../src/renderer/reader-m5-sidebar.js";

afterEach(() => {
  cleanup();
});

it("keeps the note draft when IPC save returns a failed Result", async () => {
  const note = sampleNote();
  Object.assign(window, {
    oi: {
      notes: {
        list: () => Promise.resolve({ ok: true, value: [note] }),
        update: () =>
          Promise.resolve({
            ok: false,
            error: { code: "handler_threw", retryable: true },
          }),
        delete: () => Promise.resolve({ ok: true, value: { id: note.id } }),
      },
    },
  });
  render(
    createElement(ReaderNotesPane, {
      documentId: note.documentId,
      epoch: 0,
      onJumpToAnchor: () => undefined,
    }),
  );
  fireEvent.click(await screen.findByRole("button", { name: "编辑笔记" }));
  const field = screen.getByLabelText("笔记正文");
  fireEvent.change(field, { target: { value: "还没写完的草稿" } });
  fireEvent.click(screen.getByRole("button", { name: "保存笔记" }));
  expect(await screen.findByRole("status")).toHaveProperty(
    "textContent",
    "保存失败",
  );
  expect(screen.getByLabelText("笔记正文")).toHaveProperty(
    "value",
    "还没写完的草稿",
  );
  expect(screen.getByRole("button", { name: "保存笔记" })).toBeTruthy();
});

it("keeps the note draft when notes.update rejects", async () => {
  const note = sampleNote();
  Object.assign(window, {
    oi: {
      notes: {
        list: () => Promise.resolve({ ok: true, value: [note] }),
        update: () => Promise.reject(new Error("ipc bridge")),
        delete: () => Promise.resolve({ ok: true, value: { id: note.id } }),
      },
    },
  });
  render(
    createElement(ReaderNotesPane, {
      documentId: note.documentId,
      epoch: 0,
      onJumpToAnchor: () => undefined,
    }),
  );
  fireEvent.click(await screen.findByRole("button", { name: "编辑笔记" }));
  const field = screen.getByLabelText("笔记正文");
  fireEvent.change(field, { target: { value: "还没写完的草稿" } });
  fireEvent.click(screen.getByRole("button", { name: "保存笔记" }));
  expect(await screen.findByRole("status")).toHaveProperty(
    "textContent",
    "保存失败",
  );
  expect(screen.getByLabelText("笔记正文")).toHaveProperty(
    "value",
    "还没写完的草稿",
  );
  expect(screen.getByRole("button", { name: "保存笔记" })).toBeTruthy();
});

function sampleNote() {
  const documentId = "ab".repeat(32);
  return {
    id: "note-1",
    documentId,
    anchor: {
      documentId,
      revisionId: "rev-1",
      page: 1,
      blockId: "b1",
      quote: { exact: "quoted" },
      bbox: null,
      sourceTextHash: null,
    },
    quote: "quoted",
    body: "原文",
    tags: [],
    anchorStatus: "anchored" as const,
    createdAt: "2026-11-09T00:00:00.000Z",
    updatedAt: "2026-11-09T00:00:00.000Z",
  };
}
