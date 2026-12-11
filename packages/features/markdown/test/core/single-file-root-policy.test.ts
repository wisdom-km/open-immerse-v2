import { expect, it } from "vitest";

import type { MdBlock, MdImageRef } from "@oi/contracts";

import { createOpenFile } from "../../src/index.js";
import { absolutePathLeaks } from "../../src/testing/absolute-path-leaks.js";
import { createMarkdownHarness } from "../../src/testing/markdown-harness.js";

const PATH = "/secret/root/note.md";
const BANNED = ["/secret/", "/etc/", "/outside/", "passwd"];

const MARKDOWN = [
  "![in](pic.png)",
  "",
  "![up](../secret.png)",
  "",
  "![abs](/etc/passwd.png)",
  "",
  "![sym](linked.png)",
  "",
  "![web](https://example.com/a.png)",
  "",
  "![enc](%2e%2e/secret.png)",
  "",
  "![win](C:/Windows/a.png)",
].join("\n");

it("AC-35 registers an in-root image and does not read outside paths", async () => {
  const ctx = createMarkdownHarness({
    path: PATH,
    text: MARKDOWN,
    images: {
      "pic.png": { realPath: "/secret/root/pic.png" },
      "linked.png": { realPath: "/outside/linked.png" },
    },
  });
  const result = await createOpenFile(ctx.deps)({
    kind: "dropped",
    path: PATH,
  });
  expect(result.ok).toBe(true);
  if (!result.ok) {
    return;
  }
  expect(result.value.images.map((image) => image.status)).toEqual([
    "registered",
    "outside_vault",
    "outside_vault",
    "outside_vault",
    "remote_blocked",
    "outside_vault",
    "outside_vault",
  ]);
  expect(result.value.images[0]?.assetId).toBe("asset-1");
  expect(
    result.value.images.slice(1).every((image) => image.assetId === null),
  ).toBe(true);
  expect(imageAssetIds(result.value.doc.blocks)).toEqual([
    "asset-1",
    null,
    null,
    null,
    null,
    null,
    null,
  ]);
  expect(ctx.assets.contentReads()).toBe(1);
  expect(ctx.reader.imageResolves()).toBe(2);
  expect(absolutePathLeaks(result, BANNED)).toEqual([]);
});

it("AC-35 does not read a remote image", async () => {
  const ctx = createMarkdownHarness({
    text: "![web](https://example.com/a.png)\n",
  });
  const result = await createOpenFile(ctx.deps)({ kind: "dialog" });
  expect(result.ok).toBe(true);
  if (result.ok) {
    expect(result.value.images).toEqual([
      { status: "remote_blocked", assetId: null },
    ]);
  }
  expect(ctx.assets.contentReads()).toBe(0);
  expect(ctx.reader.imageResolves()).toBe(0);
});

function imageAssetIds(blocks: readonly MdBlock[]): readonly (string | null)[] {
  const found: (string | null)[] = [];
  for (const block of blocks) {
    collect(block, found);
  }
  return found;
}

function collect(block: MdBlock, found: (string | null)[]): void {
  if (block.t === "paragraph" || block.t === "heading") {
    for (const inline of block.inline) {
      if (inline.t === "image") {
        found.push(assetId(inline.image));
      }
    }
  }
}

function assetId(image: MdImageRef): string | null {
  return image.assetId;
}
