import { expect, it } from "vitest";

import type { MdBlock } from "@oi/contracts";

import { createOpenFile } from "../../src/index.js";
import { createMarkdownHarness } from "../../src/testing/markdown-harness.js";

it("returns a prefix and truncated true when the text exceeds the injected limit", async () => {
  const ctx = createMarkdownHarness({
    text: "HELLO-TAIL",
    maxBytes: 4,
  });
  const result = await createOpenFile(ctx.deps)({ kind: "dialog" });
  expect(result.ok).toBe(true);
  if (!result.ok) {
    return;
  }
  expect(result.value.truncated).toBe(true);
  expect(paragraphText(result.value.doc.blocks)).toBe("HELL");
  expect(JSON.stringify(result)).not.toContain("TAIL");
});

it("counts UTF-8 bytes when the injected limit splits a character", async () => {
  const ctx = createMarkdownHarness({
    text: "你ab",
    maxBytes: 4,
  });
  const result = await createOpenFile(ctx.deps)({ kind: "dialog" });
  expect(result.ok).toBe(true);
  if (!result.ok) {
    return;
  }
  expect(result.value.truncated).toBe(true);
  expect(paragraphText(result.value.doc.blocks)).toBe("你a");
});

it("returns too_large when the reader refuses the file", async () => {
  const ctx = createMarkdownHarness({ fileError: "too_large" });
  const result = await createOpenFile(ctx.deps)({ kind: "dialog" });
  expect(result.ok).toBe(false);
  if (!result.ok) {
    expect(result.error.code).toBe("too_large");
  }
  expect(ctx.watcher.watching("file-1")).toBe(false);
  expect(ctx.recent.list()).toEqual([]);
});

it("returns too_large when heading-dense text exceeds the injected heading budget", async () => {
  const text = Array.from(
    { length: 32 },
    (_, index) => `# H${String(index)}`,
  ).join("\n");
  const ctx = createMarkdownHarness({
    text,
    maxBytes: 4096,
    maxHeadings: 8,
  });
  const started = Date.now();
  const result = await createOpenFile(ctx.deps)({ kind: "dialog" });
  expect(Date.now() - started).toBeLessThan(1000);
  expect(result.ok).toBe(false);
  if (!result.ok) {
    expect(result.error.code).toBe("too_large");
  }
  expect(ctx.recent.list()).toEqual([]);
});

function paragraphText(blocks: readonly MdBlock[]): string {
  const block = blocks[0];
  if (block?.t !== "paragraph") {
    return "";
  }
  const inline = block.inline[0];
  if (inline?.t !== "text") {
    return "";
  }
  return inline.v;
}
