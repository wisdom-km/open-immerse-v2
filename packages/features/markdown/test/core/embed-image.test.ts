import { expect, it } from "vitest";

import type { MdBlock, MdInline, ResolvedLink } from "@oi/contracts";

import { createOpenFile } from "../../src/index.js";
import { absolutePathLeaks } from "../../src/testing/absolute-path-leaks.js";
import { createMarkdownHarness } from "../../src/testing/markdown-harness.js";

const BANNED = ["/secret", "/etc", "passwd", "Outside", "C:", "file:"];

type SeenImage = {
  alt: string;
  destination: string;
  assetId: string | null;
};

it("matches image suffixes without regard to case", async () => {
  const ctx = createMarkdownHarness({
    text: [
      "![[a.PNG]]",
      "",
      "![[b.JPG]]",
      "",
      "![[c.JPEG]]",
      "",
      "![[d.GIF]]",
      "",
      "![[e.WEBP]]",
    ].join("\n"),
    images: {
      "a.PNG": { realPath: "/secret/root/a.PNG" },
      "b.JPG": { realPath: "/secret/root/b.JPG" },
      "c.JPEG": { realPath: "/secret/root/c.JPEG" },
      "d.GIF": { realPath: "/secret/root/d.GIF" },
      "e.WEBP": { realPath: "/secret/root/e.WEBP" },
    },
  });
  const opened = await open(ctx);
  expect(opened.images.map((image) => image.status)).toEqual([
    "registered",
    "registered",
    "registered",
    "registered",
    "registered",
  ]);
  expect(opened.images.map((image) => image.assetId)).toEqual([
    "asset-1",
    "asset-2",
    "asset-3",
    "asset-4",
    "asset-5",
  ]);
  expect(seenImages(opened.doc.blocks)).toEqual([
    { alt: "a.PNG", destination: "a.PNG", assetId: "asset-1" },
    { alt: "b.JPG", destination: "b.JPG", assetId: "asset-2" },
    { alt: "c.JPEG", destination: "c.JPEG", assetId: "asset-3" },
    { alt: "d.GIF", destination: "d.GIF", assetId: "asset-4" },
    { alt: "e.WEBP", destination: "e.WEBP", assetId: "asset-5" },
  ]);
  expect(opened.links).toEqual([]);
  expect(ctx.reader.imageResolves()).toBe(5);
  expect(ctx.assets.contentReads()).toBe(5);
  expect(absolutePathLeaks(opened, BANNED)).toEqual([]);
});

it("keeps a missing local image as an image with no assetId", async () => {
  const ctx = createMarkdownHarness({ text: "见 ![[gone.png]]\n" });
  const opened = await open(ctx);
  expect(opened.images).toEqual([{ status: "missing", assetId: null }]);
  expect(seenImages(opened.doc.blocks)).toEqual([
    { alt: "gone.png", destination: "gone.png", assetId: null },
  ]);
  expect(opened.links).toEqual([]);
  expect(ctx.reader.imageResolves()).toBe(1);
  expect(ctx.assets.contentReads()).toBe(0);
  expect(absolutePathLeaks(opened, BANNED)).toEqual([]);
});

it("turns a remote image embed into an image and does not read it", async () => {
  const remote = "https://cdn.example/a/pic.PNG?x=1";
  const httpImage = "http://cdn.example/c.JPEG";
  const plain = "https://cdn.example/a.png";
  const disguised = "https://cdn.example/note.md?file=pic.png";
  const aliasNote = "https://cdn.example/note.md|pic.png";
  const hashed = "https://cdn.example/a/pic.PNG#节";
  const ctx = createMarkdownHarness({
    text: [
      `![[${remote}]]`,
      "",
      `![[${httpImage}]]`,
      "",
      `![[${disguised}]]`,
      "",
      `![[${remote}|别名]]`,
      "",
      `![[${aliasNote}]]`,
      "",
      `![[${hashed}]]`,
      "",
      `见 ![[${plain}]] 尾`,
      "",
      "![[//cdn.example/b.jpg]]",
      "",
      "![[//cdn.example/note.md?file=pic.png]]",
    ].join("\n"),
  });
  const opened = await open(ctx);
  expect(opened.images).toEqual([
    { status: "remote_blocked", assetId: null },
    { status: "remote_blocked", assetId: null },
    { status: "remote_blocked", assetId: null },
    { status: "remote_blocked", assetId: null },
    { status: "remote_blocked", assetId: null },
  ]);
  expect(seenImages(opened.doc.blocks)).toEqual([
    { alt: remote, destination: remote, assetId: null },
    { alt: httpImage, destination: httpImage, assetId: null },
    { alt: "别名", destination: remote, assetId: null },
    { alt: plain, destination: plain, assetId: null },
    { alt: "", destination: "", assetId: null },
  ]);
  expect(opened.links).toEqual([
    external(disguised),
    external(aliasNote),
    external(hashed),
    inactive("wikilink", ""),
  ]);
  expect(textOf(opened.doc.blocks)).toContain("见 ");
  expect(textOf(opened.doc.blocks)).toContain(" 尾");
  expect(ctx.reader.imageResolves()).toBe(0);
  expect(ctx.assets.contentReads()).toBe(0);
  expect(absolutePathLeaks(opened, BANNED)).toEqual([]);
});

it("leaves headings, notes, pdfs, and other suffixes as wikilinks", async () => {
  const ctx = createMarkdownHarness({
    text: [
      "![[pic.png#节]]",
      "",
      "![[pic.png#]]",
      "",
      "![[note.md]]",
      "",
      "![[paper.pdf]]",
      "",
      "![[icon.svg]]",
      "",
      "![[plain]]",
      "",
      "[[pic.png]]",
    ].join("\n"),
    images: { "pic.png": { realPath: "/secret/root/pic.png" } },
  });
  const opened = await open(ctx);
  expect(opened.images).toEqual([]);
  expect(seenWikilinks(opened.doc.blocks)).toEqual([
    { target: "pic.png", embed: true },
    { target: "pic.png", embed: true },
    { target: "note.md", embed: true },
    { target: "paper.pdf", embed: true },
    { target: "icon.svg", embed: true },
    { target: "plain", embed: true },
    { target: "pic.png", embed: false },
  ]);
  expect(opened.links).toEqual([
    inactive("wikilink", "pic.png"),
    inactive("wikilink", "pic.png"),
    inactive("wikilink", "note.md"),
    inactive("wikilink", "paper.pdf"),
    inactive("wikilink", "icon.svg"),
    inactive("wikilink", "plain"),
    inactive("wikilink", "pic.png"),
  ]);
  expect(ctx.reader.imageResolves()).toBe(0);
  expect(ctx.assets.contentReads()).toBe(0);
  expect(absolutePathLeaks(opened, BANNED)).toEqual([]);
});

it("uses the alias for alt and ignores it when choosing the path", async () => {
  const ctx = createMarkdownHarness({
    text: [
      "![[img.PNG|别名]]",
      "",
      "![[img.png|]]",
      "",
      "![[note.md|pic.png]]",
    ].join("\n"),
    images: {
      "img.PNG": { realPath: "/secret/root/img.PNG" },
      "img.png": { realPath: "/secret/root/img.png" },
    },
  });
  const opened = await open(ctx);
  expect(opened.images.map((image) => image.assetId)).toEqual([
    "asset-1",
    "asset-2",
  ]);
  expect(seenImages(opened.doc.blocks)).toEqual([
    { alt: "别名", destination: "img.PNG", assetId: "asset-1" },
    { alt: "img.png", destination: "img.png", assetId: "asset-2" },
  ]);
  expect(seenWikilinks(opened.doc.blocks)).toEqual([
    { target: "note.md", embed: true },
  ]);
  expect(opened.links).toEqual([inactive("wikilink", "note.md")]);
  expect(ctx.reader.imageResolves()).toBe(2);
  expect(absolutePathLeaks(opened, BANNED)).toEqual([]);
});

it("converts image embeds inside a list and a quote", async () => {
  const ctx = createMarkdownHarness({
    text: ["- ![[listed.png]]", "", "> ![[quoted.jpg]]"].join("\n"),
    images: {
      "listed.png": { realPath: "/secret/root/listed.png" },
      "quoted.jpg": { realPath: "/secret/root/quoted.jpg" },
    },
  });
  const opened = await open(ctx);
  expect(seenImages(opened.doc.blocks)).toEqual([
    { alt: "listed.png", destination: "listed.png", assetId: "asset-1" },
    { alt: "quoted.jpg", destination: "quoted.jpg", assetId: "asset-2" },
  ]);
  expect(opened.links).toEqual([]);
  expect(absolutePathLeaks(opened, BANNED)).toEqual([]);
});

it("blanks file and windows image embeds", async () => {
  const ctx = createMarkdownHarness({
    text: ["![[file:///etc/passwd.png]]", "", "![[C:/Outside/a.PNG]]"].join(
      "\n",
    ),
  });
  const opened = await open(ctx);
  expect(opened.images).toEqual([
    { status: "outside_vault", assetId: null },
    { status: "outside_vault", assetId: null },
  ]);
  expect(seenImages(opened.doc.blocks)).toEqual([
    { alt: "", destination: "", assetId: null },
    { alt: "", destination: "", assetId: null },
  ]);
  expect(opened.links).toEqual([]);
  expect(ctx.reader.imageResolves()).toBe(0);
  expect(ctx.assets.contentReads()).toBe(0);
  expect(absolutePathLeaks(opened, BANNED)).toEqual([]);
});

function external(url: string): ResolvedLink {
  return { kind: "external", url, raw: url };
}

function inactive(reason: "wikilink", raw: string): ResolvedLink {
  return { kind: "inactive", reason, raw };
}

async function open(ctx: ReturnType<typeof createMarkdownHarness>): Promise<{
  images: readonly { status: string; assetId: string | null }[];
  links: readonly ResolvedLink[];
  doc: { blocks: readonly MdBlock[] };
}> {
  const opened = await createOpenFile(ctx.deps)({ kind: "dialog" });
  expect(opened.ok).toBe(true);
  if (!opened.ok) {
    throw new Error(opened.error.code);
  }
  return opened.value;
}

function seenImages(blocks: readonly MdBlock[]): SeenImage[] {
  const found: SeenImage[] = [];
  walkBlocks(blocks, found, []);
  return found;
}

function textOf(blocks: readonly MdBlock[]): string[] {
  const found: string[] = [];
  walkText(blocks, found);
  return found;
}

function walkText(blocks: readonly MdBlock[], found: string[]): void {
  for (const block of blocks) {
    if (block.t === "paragraph" || block.t === "heading") {
      for (const item of block.inline) {
        if (item.t === "text") {
          found.push(item.v);
        }
      }
    }
    if (block.t === "list") {
      for (const item of block.items) {
        walkText(item.blocks, found);
      }
    }
    if (block.t === "quote" || block.t === "footnote_def") {
      walkText(block.blocks, found);
    }
  }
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
  if (block.t === "table") {
    for (const cell of block.head) {
      walkInlines(cell, images, wikis);
    }
    for (const row of block.rows) {
      for (const cell of row) {
        walkInlines(cell, images, wikis);
      }
    }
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
    if (
      item.t === "em" ||
      item.t === "strong" ||
      item.t === "del" ||
      item.t === "link"
    ) {
      walkInlines(item.c, images, wikis);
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
