import { Value } from "@sinclair/typebox/value";
import { expect, it } from "vitest";

import {
  openMarkdownExternal,
  openMarkdownFile,
  readMarkdownFile,
  removeMarkdownRecent,
  revealMarkdownInFolder,
} from "../src/ipc/markdown-reader.js";

function opened() {
  return {
    source: { kind: "file" as const, fileId: "file-1" },
    fileName: "note.md",
    title: "Note",
    truncated: false,
    links: [] as const,
    doc: {
      fileId: "file-1",
      revision: "rev-1",
      blockCount: 0,
      outline: [],
      from: 0,
      blocks: [],
    },
  };
}

it("reads a source with the open result and without cancelled", () => {
  expect(
    Value.Check(readMarkdownFile.request, {
      source: { kind: "file", fileId: "file-1" },
    }),
  ).toBe(true);
  expect(
    Value.Check(readMarkdownFile.request, {
      source: { kind: "vault", vaultId: "vault-1", fileId: "file-1" },
    }),
  ).toBe(true);
  expect(Value.Check(readMarkdownFile.request, {})).toBe(false);
  expect(
    Value.Check(readMarkdownFile.request, {
      source: { kind: "file", fileId: "file-1" },
      path: "/tmp/note.md",
    }),
  ).toBe(false);
  expect(
    Value.Check(readMarkdownFile.request, {
      source: { kind: "file", fileId: "/tmp/note.md" },
    }),
  ).toBe(false);
  expect(Value.Check(readMarkdownFile.response, opened())).toBe(true);
  expect(
    Value.Check(readMarkdownFile.response, {
      ...opened(),
      path: "/tmp/note.md",
    }),
  ).toBe(false);
  expect(readMarkdownFile.errors.map((error) => error.code)).not.toContain(
    "cancelled",
  );
  expect(readMarkdownFile.errors.map((error) => error.code)).not.toContain(
    "not_markdown",
  );
  expect(readMarkdownFile.response).toBe(openMarkdownFile.response);
});

it("removes a recent id and rejects a path on the empty success body", () => {
  expect(
    Value.Check(removeMarkdownRecent.request, { recentId: "recent-1" }),
  ).toBe(true);
  expect(Value.Check(removeMarkdownRecent.request, {})).toBe(false);
  expect(
    Value.Check(removeMarkdownRecent.request, {
      recentId: "recent-1",
      path: "/tmp/note.md",
    }),
  ).toBe(false);
  expect(Value.Check(removeMarkdownRecent.request, { recentId: "a/b" })).toBe(
    false,
  );
  expect(Value.Check(removeMarkdownRecent.response, {})).toBe(true);
  expect(
    Value.Check(removeMarkdownRecent.response, { path: "/tmp/note.md" }),
  ).toBe(false);
  expect(removeMarkdownRecent.channel).toBe("markdown.removeRecent");
});

it("reveals a file id in a folder without returning a path", () => {
  expect(
    Value.Check(revealMarkdownInFolder.request, { fileId: "file-1" }),
  ).toBe(true);
  expect(Value.Check(revealMarkdownInFolder.request, {})).toBe(false);
  expect(
    Value.Check(revealMarkdownInFolder.request, {
      fileId: "file-1",
      path: "/tmp/note.md",
    }),
  ).toBe(false);
  expect(
    Value.Check(revealMarkdownInFolder.request, { fileId: "/tmp/note.md" }),
  ).toBe(false);
  expect(Value.Check(revealMarkdownInFolder.response, {})).toBe(true);
  expect(Value.Check(revealMarkdownInFolder.response, { folder: "/tmp" })).toBe(
    false,
  );
});

it("accepts an external url shape and rejects a path field", () => {
  expect(
    Value.Check(openMarkdownExternal.request, {
      url: "https://example.com/a",
    }),
  ).toBe(true);
  expect(
    Value.Check(openMarkdownExternal.request, { url: "http://example.com" }),
  ).toBe(true);
  expect(
    Value.Check(openMarkdownExternal.request, { url: "mailto:a@b.c" }),
  ).toBe(true);
  expect(
    Value.Check(openMarkdownExternal.request, { url: "file:///tmp/a" }),
  ).toBe(true);
  expect(Value.Check(openMarkdownExternal.request, {})).toBe(false);
  expect(
    Value.Check(openMarkdownExternal.request, {
      url: "https://example.com",
      path: "/tmp/note.md",
    }),
  ).toBe(false);
  expect(Value.Check(openMarkdownExternal.response, {})).toBe(true);
  expect(
    Value.Check(openMarkdownExternal.response, { path: "/tmp/note.md" }),
  ).toBe(false);
  expect(openMarkdownExternal.errors.map((error) => error.code)).toContain(
    "rejected",
  );
});
