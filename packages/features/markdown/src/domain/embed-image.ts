import type {
  MdBlock,
  MdDocument,
  MdInline,
  MdListItem,
  SourceSpan,
} from "@oi/contracts";

import { sealVisibleText } from "./single-file-root-policy.js";

const IMAGE_SUFFIXES = [".png", ".jpg", ".jpeg", ".gif", ".webp"] as const;

type WikiInline = Extract<MdInline, { t: "wikilink" }>;

/**
 * D-02 方案 A。在 imageDestinations 之前，把无 #、且路径后缀是图片的 embed 改成 image。
 * 后缀与桌面 markdown-asset-protocol 的五张表对齐，比较前转小写。
 * http(s) 会被现有自动链接先拆成「![[ + 链接 + ]]」，这里按这个形状折回去，不改解析器。
 * 笔记、PDF、其他后缀和无后缀保持原节点。绝对路径只留在登记前的 destination，alt 先洗净。
 */
export function rewriteEmbedImages(doc: MdDocument): MdDocument {
  return { ...doc, blocks: doc.blocks.map(rewriteBlock) };
}

function rewriteBlock(block: MdBlock): MdBlock {
  switch (block.t) {
    case "heading":
    case "paragraph":
      return { ...block, inline: rewriteInlines(block.inline) };
    case "list":
      return { ...block, items: block.items.map(rewriteItem) };
    case "quote":
    case "footnote_def":
      return { ...block, blocks: block.blocks.map(rewriteBlock) };
    case "table":
      return {
        ...block,
        head: block.head.map(rewriteInlines),
        rows: block.rows.map((row) => row.map(rewriteInlines)),
      };
    default:
      return block;
  }
}

function rewriteItem(item: MdListItem): MdListItem {
  return { ...item, blocks: item.blocks.map(rewriteBlock) };
}

function rewriteInlines(inline: readonly MdInline[]): MdInline[] {
  const out: MdInline[] = [];
  let index = 0;
  while (index < inline.length) {
    const folded = foldAt(inline, index);
    if (folded === null) {
      const item = inline[index];
      if (item !== undefined) {
        out.push(rewriteInline(item));
      }
      index += 1;
      continue;
    }
    pushFold(out, folded);
    index = folded.next;
  }
  return out;
}

function rewriteInline(inline: MdInline): MdInline {
  switch (inline.t) {
    case "wikilink":
      return imageEmbed(inline);
    case "em":
    case "strong":
    case "del":
    case "link":
      return { ...inline, c: rewriteInlines(inline.c) };
    default:
      return inline;
  }
}

function imageEmbed(inline: WikiInline): MdInline {
  if (!convertsToImage(inline)) {
    return inline;
  }
  return imageInline(inline.target, altText(inline), inline.src);
}

type Fold = {
  readonly prefix: string;
  readonly prefixSrc: SourceSpan;
  readonly suffix: string;
  readonly suffixSrc: SourceSpan;
  readonly image: MdInline;
  readonly next: number;
};

function foldAt(inline: readonly MdInline[], index: number): Fold | null {
  const opening = markerEnd(inline[index], "![[");
  const link = inline[index + 1];
  const closing = markerStart(inline[index + 2], "]]");
  if (opening === null || closing === null || link?.t !== "link") {
    return null;
  }
  const parts = remoteImageParts(link.destination);
  if (parts === null) {
    return null;
  }
  return {
    prefix: opening.text,
    prefixSrc: opening.src,
    suffix: closing.text,
    suffixSrc: closing.src,
    image: imageInline(parts.target, parts.alt, link.src),
    next: index + 3,
  };
}

function markerEnd(
  inline: MdInline | undefined,
  marker: "![[",
): { text: string; src: SourceSpan } | null {
  if (inline?.t !== "text" || !inline.v.endsWith(marker)) {
    return null;
  }
  return { text: inline.v.slice(0, -marker.length), src: inline.src };
}

function markerStart(
  inline: MdInline | undefined,
  marker: "]]",
): { text: string; src: SourceSpan } | null {
  if (inline?.t !== "text" || !inline.v.startsWith(marker)) {
    return null;
  }
  return { text: inline.v.slice(marker.length), src: inline.src };
}

function remoteImageParts(
  destination: string,
): { target: string; alt: string } | null {
  const aliasAt = destination.indexOf("|");
  const target = aliasAt === -1 ? destination : destination.slice(0, aliasAt);
  const alias = aliasAt === -1 ? "" : destination.slice(aliasAt + 1);
  if (target.includes("#") || !isRemoteUrl(target)) {
    return null;
  }
  if (!hasImageSuffix(remotePathname(target))) {
    return null;
  }
  return { target, alt: alias.length === 0 ? target : alias };
}

function pushFold(out: MdInline[], fold: Fold): void {
  if (fold.prefix.length > 0) {
    out.push({ t: "text", v: fold.prefix, src: fold.prefixSrc });
  }
  out.push(fold.image);
  if (fold.suffix.length > 0) {
    out.push({ t: "text", v: fold.suffix, src: fold.suffixSrc });
  }
}

function imageInline(target: string, alt: string, src: SourceSpan): MdInline {
  return {
    t: "image",
    src,
    image: {
      alt: sealVisibleText(alt),
      destination: target,
      assetId: null,
    },
  };
}

function convertsToImage(inline: WikiInline): boolean {
  if (!inline.embed || inline.heading !== undefined) {
    return false;
  }
  if (inline.target.includes("#")) {
    return false;
  }
  return hasImageSuffix(pathForSuffix(inline.target));
}

function altText(inline: WikiInline): string {
  const alias = inline.alias;
  if (alias === undefined || alias.length === 0) {
    return inline.target;
  }
  return alias;
}

function pathForSuffix(target: string): string {
  if (!isRemoteUrl(target)) {
    return target;
  }
  return remotePathname(target);
}

function isRemoteUrl(target: string): boolean {
  return /^https?:\/\//i.test(target) || target.startsWith("//");
}

function remotePathname(target: string): string {
  const slash = target.indexOf("/", schemeEnd(target));
  if (slash === -1) {
    return "";
  }
  return cutQuery(target.slice(slash));
}

function schemeEnd(target: string): number {
  if (target.startsWith("//")) {
    return 2;
  }
  const match = /^https?:\/\//i.exec(target);
  return match === null ? 0 : match[0].length;
}

function cutQuery(path: string): string {
  const cut = path.search(/[?#]/);
  if (cut === -1) {
    return path;
  }
  return path.slice(0, cut);
}

function hasImageSuffix(path: string): boolean {
  const lower = path.toLowerCase();
  return IMAGE_SUFFIXES.some((suffix) => lower.endsWith(suffix));
}
