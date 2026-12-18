import type {
  MdBlock,
  MdDocument,
  MdInline,
  ResolvedLink,
} from "@oi/contracts";

import { sealVisibleText } from "./single-file-root-policy.js";

/**
 * 把行内链接和 wikilink 收成 seam 上的类别。
 * external 只放行 http / https / mailto。
 * 绝对路径与 file: 的 raw 置空。同文件 #标题 只标 anchor，不滚动。
 * 已转成 image 的 embed 不再是 wikilink，不会进入这里。
 */
export function collectResolvedLinks(
  doc: MdDocument,
): readonly ResolvedLink[] {
  const found: ResolvedLink[] = [];
  collectBlocks(doc.blocks, found);
  return found;
}

function collectBlocks(
  blocks: readonly MdBlock[],
  found: ResolvedLink[],
): void {
  for (const block of blocks) {
    collectBlock(block, found);
  }
}

function collectBlock(block: MdBlock, found: ResolvedLink[]): void {
  switch (block.t) {
    case "heading":
    case "paragraph":
      collectInlines(block.inline, found);
      return;
    case "list":
      for (const item of block.items) {
        collectBlocks(item.blocks, found);
      }
      return;
    case "quote":
    case "footnote_def":
      collectBlocks(block.blocks, found);
      return;
    case "table":
      collectTable(block, found);
      return;
    default:
      return;
  }
}

function collectTable(
  block: Extract<MdBlock, { t: "table" }>,
  found: ResolvedLink[],
): void {
  for (const cell of block.head) {
    collectInlines(cell, found);
  }
  for (const row of block.rows) {
    for (const cell of row) {
      collectInlines(cell, found);
    }
  }
}

function collectInlines(
  inline: readonly MdInline[],
  found: ResolvedLink[],
): void {
  for (const item of inline) {
    collectInline(item, found);
  }
}

function collectInline(inline: MdInline, found: ResolvedLink[]): void {
  switch (inline.t) {
    case "link":
      found.push(classifyDestination(inline.destination));
      collectInlines(inline.c, found);
      return;
    case "wikilink":
      found.push(classifyWikilink(inline.target));
      return;
    case "em":
    case "strong":
    case "del":
      collectInlines(inline.c, found);
      return;
    default:
      return;
  }
}

function classifyDestination(destination: string): ResolvedLink {
  if (isSameFileAnchor(destination)) {
    return inactive("anchor", destination);
  }
  if (isAllowedExternal(destination)) {
    return { kind: "external", url: destination, raw: destination };
  }
  if (isUriScheme(destination)) {
    return inactive("unsupported_scheme", sealVisibleText(destination));
  }
  return inactive("relative", sealVisibleText(destination));
}

function classifyWikilink(target: string): ResolvedLink {
  return inactive("wikilink", sealVisibleText(target));
}

function inactive(
  reason: "relative" | "wikilink" | "unsupported_scheme" | "anchor",
  raw: string,
): ResolvedLink {
  return { kind: "inactive", reason, raw };
}

function isSameFileAnchor(destination: string): boolean {
  return destination.startsWith("#");
}

function isAllowedExternal(destination: string): boolean {
  return /^(?:https?|mailto):/i.test(destination);
}

/**
 * 盘符不是协议。这一条与 single-file-root-policy 的路径分类一致。
 */
function isUriScheme(destination: string): boolean {
  return (
    /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(destination) &&
    !/^[a-zA-Z]:/.test(destination)
  );
}
