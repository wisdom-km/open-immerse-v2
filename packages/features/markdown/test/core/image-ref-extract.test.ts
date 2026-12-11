import { expect, it } from "vitest";

import type { MdBlock } from "@oi/contracts";

import { createOpenFile } from "../../src/index.js";
import { absolutePathLeaks } from "../../src/testing/absolute-path-leaks.js";
import { createMarkdownHarness } from "../../src/testing/markdown-harness.js";

it("does not register an embed wikilink as an image", async () => {
  const ctx = createMarkdownHarness({
    text: "见 ![[pic.png]]\n",
    images: { "pic.png": { realPath: "/secret/root/pic.png" } },
  });
  const result = await createOpenFile(ctx.deps)({ kind: "dialog" });
  expect(result.ok).toBe(true);
  if (!result.ok) {
    return;
  }
  expect(result.value.images).toEqual([]);
  expect(wikilinkEmbeds(result.value.doc.blocks)).toEqual([
    { target: "pic.png", embed: true },
  ]);
  expect(ctx.assets.contentReads()).toBe(0);
  expect(ctx.reader.imageResolves()).toBe(0);
});

it("strips an absolute wikilink target from the seam result", async () => {
  const ctx = createMarkdownHarness({
    text: "见 ![[/etc/passwd.png]]\n",
  });
  const result = await createOpenFile(ctx.deps)({ kind: "dialog" });
  expect(result.ok).toBe(true);
  if (result.ok) {
    expect(wikilinkEmbeds(result.value.doc.blocks)).toEqual([
      { target: "", embed: true },
    ]);
  }
  expect(absolutePathLeaks(result, ["/etc", "passwd"])).toEqual([]);
  expect(ctx.assets.contentReads()).toBe(0);
});

function wikilinkEmbeds(
  blocks: readonly MdBlock[],
): { target: string; embed: boolean }[] {
  const found: { target: string; embed: boolean }[] = [];
  for (const block of blocks) {
    if (block.t !== "paragraph") {
      continue;
    }
    for (const inline of block.inline) {
      if (inline.t === "wikilink") {
        found.push({ target: inline.target, embed: inline.embed });
      }
    }
  }
  return found;
}
