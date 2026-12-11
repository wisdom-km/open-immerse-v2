import { expect, it } from "vitest";

import { createOpenFile } from "../../src/index.js";
import { absolutePathLeaks } from "../../src/testing/absolute-path-leaks.js";
import { createMarkdownHarness } from "../../src/testing/markdown-harness.js";

const BANNED = ["/secret", "/tmp"];

it("AC-34 returns not_markdown when the extension is not .md", async () => {
  const ctx = createMarkdownHarness({ path: "/secret/root/notes.txt" });
  const result = await createOpenFile(ctx.deps)({ kind: "dialog" });
  expect(result.ok).toBe(false);
  if (!result.ok) {
    expect(result.error.code).toBe("not_markdown");
  }
  expect(ctx.reader.textReads()).toBe(0);
  expect(ctx.recent.list()).toEqual([]);
  expect(absolutePathLeaks(result, BANNED)).toEqual([]);
});

it("returns not_markdown when the extension is .markdown", async () => {
  const ctx = createMarkdownHarness({ path: "/secret/root/notes.markdown" });
  const result = await createOpenFile(ctx.deps)({
    kind: "dropped",
    path: ctx.path,
  });
  expect(result.ok).toBe(false);
  if (!result.ok) {
    expect(result.error.code).toBe("not_markdown");
  }
  expect(ctx.reader.textReads()).toBe(0);
});

it("returns not_markdown when the extension is .MD", async () => {
  const ctx = createMarkdownHarness({ path: "/secret/root/Notes.MD" });
  const result = await createOpenFile(ctx.deps)({
    kind: "dropped",
    path: ctx.path,
  });
  expect(result.ok).toBe(false);
  if (!result.ok) {
    expect(result.error.code).toBe("not_markdown");
  }
  expect(ctx.reader.textReads()).toBe(0);
});

it("opens a .md file from the dialog, a drop, and a recent id", async () => {
  const dialog = createMarkdownHarness();
  const opened = await createOpenFile(dialog.deps)({ kind: "dialog" });
  expect(opened.ok).toBe(true);
  if (opened.ok) {
    expect(opened.value.source).toEqual({
      kind: "file",
      fileId: opened.value.doc.fileId,
    });
    expect(opened.value.truncated).toBe(false);
  }
  expect(dialog.picker.picks()).toBe(1);
  expect(absolutePathLeaks(opened, BANNED)).toEqual([]);

  const dropped = createMarkdownHarness();
  const fromDrop = await createOpenFile(dropped.deps)({
    kind: "dropped",
    path: dropped.path,
  });
  expect(fromDrop.ok).toBe(true);
  expect(dropped.picker.picks()).toBe(0);

  const recent = createMarkdownHarness();
  recent.recent.seed({
    recentId: "recent-seed",
    path: recent.path,
    fileName: "note.md",
    folderName: "root",
  });
  const fromRecent = await createOpenFile(recent.deps)({
    kind: "recent",
    recentId: "recent-seed",
  });
  expect(fromRecent.ok).toBe(true);
  expect(recent.reader.textReads()).toBe(1);
  expect(absolutePathLeaks(fromRecent, BANNED)).toEqual([]);
});
