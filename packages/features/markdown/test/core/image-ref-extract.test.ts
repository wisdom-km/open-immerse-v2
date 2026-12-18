import { expect, it } from "vitest";

import type { MdBlock, MdInline } from "@oi/contracts";

import { createOpenFile } from "../../src/index.js";
import { absolutePathLeaks } from "../../src/testing/absolute-path-leaks.js";
import { createMarkdownHarness } from "../../src/testing/markdown-harness.js";

type SeenImage = {
  alt: string;
  destination: string;
  assetId: string | null;
};

it("registers a local image embed and keeps it out of links", async () => {
  const ctx = createMarkdownHarness({
    text: "见 ![[pic.png]]\n",
    images: { "pic.png": { realPath: "/secret/root/pic.png" } },
  });
  const result = await createOpenFile(ctx.deps)({ kind: "dialog" });
  expect(result.ok).toBe(true);
  if (!result.ok) {
    return;
  }
  expect(result.value.images).toEqual([
    { status: "registered", assetId: "asset-1" },
  ]);
  expect(seenImages(result.value.doc.blocks)).toEqual([
    { alt: "pic.png", destination: "pic.png", assetId: "asset-1" },
  ]);
  expect(seenWikilinks(result.value.doc.blocks)).toEqual([]);
  expect(result.value.links).toEqual([]);
  expect(ctx.assets.contentReads()).toBe(1);
  expect(ctx.reader.imageResolves()).toBe(1);
  expect(absolutePathLeaks(result, ["/secret", "/etc"])).toEqual([]);
});

it("turns an absolute image embed into an image without leaking the path", async () => {
  const ctx = createMarkdownHarness({
    text: "见 ![[/etc/passwd.png]]\n",
  });
  const result = await createOpenFile(ctx.deps)({ kind: "dialog" });
  expect(result.ok).toBe(true);
  if (!result.ok) {
    return;
  }
  expect(result.value.images).toEqual([
    { status: "outside_vault", assetId: null },
  ]);
  expect(seenImages(result.value.doc.blocks)).toEqual([
    { alt: "", destination: "", assetId: null },
  ]);
  expect(seenWikilinks(result.value.doc.blocks)).toEqual([]);
  expect(result.value.links).toEqual([]);
  expect(absolutePathLeaks(result, ["/etc", "passwd"])).toEqual([]);
  expect(ctx.assets.contentReads()).toBe(0);
  expect(ctx.reader.imageResolves()).toBe(0);
});

function seenImages(blocks: readonly MdBlock[]): SeenImage[] {
  const found: SeenImage[] = [];
  walkBlocks(blocks, found, []);
  return found;
}

function seenWikilinks(
  blocks: readonly MdBlock[],
): { target: string; embed: boolean }[] {
  const found: { target: string; embed: boolean }[] = [];
  walkBlocks(blocks, [], found);
  return found;
}

function walkBlocks(
  blocks: readonly MdBlock[],
  images: SeenImage[],
  wikis: { target: string; embed: boolean }[],
): void {
  for (const block of blocks) {
    walkBlock(block, images, wikis);
  }
}

function walkBlock(
  block: MdBlock,
  images: SeenImage[],
  wikis: { target: string; embed: boolean }[],
): void {
  if (block.t === "image") {
    images.push(seenImage(block.image));
  }
  if (block.t === "paragraph" || block.t === "heading") {
    walkInlines(block.inline, images, wikis);
  }
  if (block.t === "list") {
    for (const item of block.items) {
      walkBlocks(item.blocks, images, wikis);
    }
  }
  if (block.t === "quote" || block.t === "footnote_def") {
    walkBlocks(block.blocks, images, wikis);
  }
}

function walkInlines(
  inline: readonly MdInline[],
  images: SeenImage[],
  wikis: { target: string; embed: boolean }[],
): void {
  for (const item of inline) {
    if (item.t === "image") {
      images.push(seenImage(item.image));
    }
    if (item.t === "wikilink") {
      wikis.push({ target: item.target, embed: item.embed });
    }
  }
}

function seenImage(image: SeenImage): SeenImage {
  return {
    alt: image.alt,
    destination: image.destination,
    assetId: image.assetId,
  };
}
