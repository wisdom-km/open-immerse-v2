import { expect, it } from "vitest";

import {
  createClose,
  createOpenFile,
  createReadFile,
} from "../../src/index.js";
import { createMarkdownHarness } from "../../src/testing/markdown-harness.js";

it("AC-36 stops watching when the file is closed", async () => {
  const ctx = createMarkdownHarness({ debounceMs: 20 });
  const opened = await createOpenFile(ctx.deps)({ kind: "dialog" });
  expect(opened.ok).toBe(true);
  if (!opened.ok) {
    return;
  }
  const fileId = opened.value.source.fileId;
  expect(ctx.watcher.watching(fileId)).toBe(true);
  ctx.watcher.emit(fileId, { change: "modified", revision: "later" });
  const closed = createClose(ctx.deps.sessions)({ fileId });
  expect(closed).toEqual({ ok: true, value: undefined });
  expect(ctx.watcher.watching(fileId)).toBe(false);
  ctx.clock.set(20);
  await ctx.delay.fire();
  ctx.watcher.emit(fileId, { change: "modified", revision: "later" });
  expect(ctx.reader.textReads()).toBe(1);
  expect(ctx.events).toEqual([]);
  expect(createClose(ctx.deps.sessions)({ fileId }).ok).toBe(false);
  const reread = await createReadFile(ctx.deps)({
    source: { kind: "file", fileId },
  });
  expect(reread.ok).toBe(false);
  if (!reread.ok) {
    expect(reread.error.code).toBe("not_found");
  }
});
