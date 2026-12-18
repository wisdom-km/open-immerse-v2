import { expect, it } from "vitest";

import { createOpenFile, createReadFile } from "../../src/index.js";
import { absolutePathLeaks } from "../../src/testing/absolute-path-leaks.js";
import { createMarkdownHarness } from "../../src/testing/markdown-harness.js";

const BANNED = ["/secret"];

it("returns the file name, title, and truncated flag from open and readFile", async () => {
  const ctx = createMarkdownHarness({
    path: "/secret/root/paper.md",
    text: "# Paper\n\nHello\n",
  });
  const opened = await createOpenFile(ctx.deps)({ kind: "dialog" });
  expect(opened.ok).toBe(true);
  if (!opened.ok) {
    return;
  }
  expect(opened.value.fileName).toBe("paper.md");
  expect(opened.value.title).toBe("Paper");
  expect(opened.value.truncated).toBe(false);
  expect(opened.value.links).toEqual([]);
  expect(opened.value.doc).not.toHaveProperty("title");
  expect(opened.value.doc).not.toHaveProperty("fileName");
  expect(opened.value.doc).not.toHaveProperty("truncated");
  expect(opened.value.doc).not.toHaveProperty("links");
  expect(absolutePathLeaks(opened, BANNED)).toEqual([]);

  const read = await createReadFile(ctx.deps)({
    source: opened.value.source,
  });
  expect(read.ok).toBe(true);
  if (!read.ok) {
    return;
  }
  expect(read.value.fileName).toBe("paper.md");
  expect(read.value.title).toBe("Paper");
  expect(read.value.truncated).toBe(false);
  expect(read.value.links).toEqual([]);
  expect(absolutePathLeaks(read, BANNED)).toEqual([]);

  ctx.reader.setText(ctx.path, "No heading\n");
  const again = await createReadFile(ctx.deps)({
    source: opened.value.source,
  });
  expect(again.ok).toBe(true);
  if (!again.ok) {
    return;
  }
  expect(again.value.fileName).toBe("paper.md");
  expect(again.value.title).toBe("");
  expect(absolutePathLeaks(again, BANNED)).toEqual([]);
});

it("copies truncated onto the open and read results", async () => {
  const ctx = createMarkdownHarness({
    text: "abcdefghijklmnopqrstuvwxyz\n",
    maxBytes: 4,
  });
  const opened = await createOpenFile(ctx.deps)({ kind: "dialog" });
  expect(opened.ok).toBe(true);
  if (!opened.ok) {
    return;
  }
  expect(opened.value.truncated).toBe(true);
  expect(opened.value.fileName).toBe("note.md");
  const read = await createReadFile(ctx.deps)({
    source: opened.value.source,
  });
  expect(read.ok).toBe(true);
  if (read.ok) {
    expect(read.value.truncated).toBe(true);
    expect(read.value.fileName).toBe("note.md");
  }
  expect(absolutePathLeaks(opened, BANNED)).toEqual([]);
});
