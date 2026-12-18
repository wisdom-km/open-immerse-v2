import { expect, it } from "vitest";

import {
  createListRecent,
  createOpenFile,
  createReadFile,
  createRemoveRecent,
} from "../../src/index.js";
import { absolutePathLeaks } from "../../src/testing/absolute-path-leaks.js";
import { createMarkdownHarness } from "../../src/testing/markdown-harness.js";

it("removes the recent row and leaves the file readable", async () => {
  const ctx = createMarkdownHarness({ text: "Keep\n" });
  const opened = await createOpenFile(ctx.deps)({ kind: "dialog" });
  expect(opened.ok).toBe(true);
  if (!opened.ok) {
    return;
  }
  const removed = createRemoveRecent(ctx.deps.recent)("recent-1");
  expect(removed).toEqual({ ok: true, value: undefined });
  expect(createListRecent(ctx.deps.recent)()).toEqual({
    ok: true,
    value: [],
  });
  ctx.reader.setText(ctx.path, "Still here\n");
  const read = await createReadFile(ctx.deps)({
    source: opened.value.source,
  });
  expect(read.ok).toBe(true);
  if (read.ok) {
    expect(read.value.fileName).toBe("note.md");
    expect(read.value.doc.revision).not.toBe(opened.value.doc.revision);
  }
  const unknown = createRemoveRecent(ctx.deps.recent)("absent");
  expect(unknown.ok).toBe(false);
  if (!unknown.ok) {
    expect(unknown.error.code).toBe("not_found");
  }
  expect(absolutePathLeaks(read, ["/secret"])).toEqual([]);
  expect(ctx.reader.textReads()).toBe(2);
});
