import { expect, it } from "vitest";

import { createOpenFile, renderMarkdown } from "../../src/index.js";
import { createMarkdownHarness } from "../../src/testing/markdown-harness.js";

it("parses tens of thousands of duplicate headings without quadratic slug growth", () => {
  const text = Array.from({ length: 20_000 }, () => "#").join("\n");
  const started = Date.now();
  const doc = renderMarkdown(text, "note");
  expect(Date.now() - started).toBeLessThan(1000);
  expect(doc.headings).toHaveLength(20_000);
  expect(doc.headings[0]?.id).toBe("section");
  expect(doc.headings[1]?.id).toBe("section-2");
  expect(doc.headings[19_999]?.id).toBe("section-20000");
});

it("returns too_large within one second for a heading-dense prefix", async () => {
  const text = Array.from({ length: 30_000 }, () => "#").join("\n");
  const ctx = createMarkdownHarness({
    text,
    maxBytes: 5 * 1024 * 1024,
    maxHeadings: 4096,
  });
  const started = Date.now();
  const result = await createOpenFile(ctx.deps)({ kind: "dialog" });
  expect(Date.now() - started).toBeLessThan(1000);
  expect(result.ok).toBe(false);
  if (!result.ok) {
    expect(result.error.code).toBe("too_large");
  }
});
