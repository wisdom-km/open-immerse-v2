import { expect, it } from "vitest";

import { createOpenFile } from "../../src/index.js";
import { absolutePathLeaks } from "../../src/testing/absolute-path-leaks.js";
import { createMarkdownHarness } from "../../src/testing/markdown-harness.js";

it("AC-36 does not reload when the revision is unchanged", async () => {
  const ctx = createMarkdownHarness({ debounceMs: 20 });
  const opened = await createOpenFile(ctx.deps)({ kind: "dialog" });
  expect(opened.ok).toBe(true);
  if (!opened.ok || opened.value.doc.fileId === null) {
    return;
  }
  const fileId = opened.value.doc.fileId;
  ctx.watcher.emit(fileId, {
    change: "modified",
    revision: opened.value.doc.revision,
  });
  ctx.clock.set(20);
  await ctx.delay.fire();
  expect(ctx.reader.textReads()).toBe(1);
  expect(ctx.events).toEqual([]);
  expect(ctx.delay.delays()[0]).toBe(20);
});

it("reloads once after the injected debounce when the revision changes", async () => {
  const ctx = createMarkdownHarness({ debounceMs: 20, text: "Hello\n" });
  const opened = await createOpenFile(ctx.deps)({ kind: "dialog" });
  expect(opened.ok).toBe(true);
  if (!opened.ok || opened.value.doc.fileId === null) {
    return;
  }
  const fileId = opened.value.doc.fileId;
  const previous = opened.value.doc.revision;
  ctx.watcher.emit(fileId, { change: "modified", revision: "hint-1" });
  ctx.clock.set(5);
  ctx.reader.setText(ctx.path, "Hello!\n");
  ctx.watcher.emit(fileId, { change: "modified", revision: "hint-2" });
  ctx.clock.set(20);
  await ctx.delay.fire();
  expect(ctx.reader.textReads()).toBe(1);
  ctx.clock.set(25);
  await ctx.delay.fire();
  expect(ctx.reader.textReads()).toBe(2);
  expect(ctx.events).toHaveLength(1);
  expect(ctx.events[0]?.change).toBe("modified");
  expect(ctx.events[0]?.revision).not.toBe(previous);
  expect(ctx.events[0]?.revision).not.toBe("hint-2");
  expect(ctx.delay.delays()[0]).toBe(20);
  expect(absolutePathLeaks(ctx.events, ["/secret"])).toEqual([]);
});

it("publishes deleted without reading the file again", async () => {
  const ctx = createMarkdownHarness({ debounceMs: 20 });
  const opened = await createOpenFile(ctx.deps)({ kind: "dialog" });
  expect(opened.ok).toBe(true);
  if (!opened.ok || opened.value.doc.fileId === null) {
    return;
  }
  ctx.watcher.emit(opened.value.doc.fileId, { change: "deleted" });
  ctx.clock.set(20);
  await ctx.delay.fire();
  expect(ctx.reader.textReads()).toBe(1);
  expect(ctx.events).toEqual([
    { fileId: opened.value.doc.fileId, change: "deleted" },
  ]);
});
