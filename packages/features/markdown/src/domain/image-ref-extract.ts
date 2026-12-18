import type {
  AssetId,
  MdBlock,
  MdDocument,
  MdImageRef,
  MdInline,
  MdListItem,
} from "@oi/contracts";

import { sealVisibleText } from "./single-file-root-policy.js";

export type ImageStatus =
  | "registered"
  | "outside_vault"
  | "remote_blocked"
  | "missing"
  | "unsupported";

export type ImageBinding = {
  readonly status: ImageStatus;
  readonly assetId: AssetId | null;
};

/**
 * 只收集 MdDocument 里的 image 节点。
 * D-02 方案 A 已定：符合条件的 embed wikilink 应在调用本函数之前转成 image。
 * 现有分类只判断路径位置与远程，不判断图片类型。扩展名分界未拍板，因此还没有转换。
 */
export function imageDestinations(doc: MdDocument): readonly string[] {
  const found: string[] = [];
  mapMarkdownImages(doc, (image) => {
    found.push(image.destination);
    return image;
  });
  return found;
}

export function applyImageBindings(
  doc: MdDocument,
  bindings: readonly ImageBinding[],
): MdDocument {
  const cursor = { index: 0 };
  return mapMarkdownImages(doc, (image) => {
    const binding = bindings[cursor.index];
    cursor.index += 1;
    return {
      alt: image.alt,
      destination: image.destination,
      assetId: binding?.assetId ?? null,
    };
  });
}

function mapMarkdownImages(
  doc: MdDocument,
  mapImage: (image: MdImageRef) => MdImageRef,
): MdDocument {
  return {
    ...doc,
    blocks: doc.blocks.map((block) => mapBlock(block, mapImage)),
  };
}

function mapBlock(
  block: MdBlock,
  mapImage: (image: MdImageRef) => MdImageRef,
): MdBlock {
  switch (block.t) {
    case "heading":
    case "paragraph":
      return { ...block, inline: mapInlines(block.inline, mapImage) };
    case "list":
      return {
        ...block,
        items: block.items.map((item) => mapItem(item, mapImage)),
      };
    case "quote":
    case "footnote_def":
      return {
        ...block,
        blocks: block.blocks.map((child) => mapBlock(child, mapImage)),
      };
    case "table":
      return {
        ...block,
        head: block.head.map((row) => mapInlines(row, mapImage)),
        rows: block.rows.map((row) =>
          row.map((cell) => mapInlines(cell, mapImage)),
        ),
      };
    case "image":
      return { ...block, image: sealImage(mapImage(block.image)) };
    case "code":
    case "math":
    case "hr":
    case "html_blocked":
    case "formula_crop":
      return block;
    default:
      return block;
  }
}

function mapItem(
  item: MdListItem,
  mapImage: (image: MdImageRef) => MdImageRef,
): MdListItem {
  return {
    ...item,
    blocks: item.blocks.map((block) => mapBlock(block, mapImage)),
  };
}

function mapInlines(
  inline: readonly MdInline[],
  mapImage: (image: MdImageRef) => MdImageRef,
): MdInline[] {
  return inline.map((item) => mapInline(item, mapImage));
}

function mapInline(
  inline: MdInline,
  mapImage: (image: MdImageRef) => MdImageRef,
): MdInline {
  switch (inline.t) {
    case "image":
      return { ...inline, image: sealImage(mapImage(inline.image)) };
    case "em":
    case "strong":
    case "del":
      return { ...inline, c: mapInlines(inline.c, mapImage) };
    case "link":
      return {
        ...inline,
        destination: sealVisibleText(inline.destination),
        c: mapInlines(inline.c, mapImage),
      };
    case "wikilink":
      return { ...inline, target: sealVisibleText(inline.target) };
    case "text":
    case "code":
    case "math":
    case "br":
    case "footnote_ref":
    case "html_blocked":
      return inline;
    default:
      return inline;
  }
}

function sealImage(image: MdImageRef): MdImageRef {
  return {
    alt: image.alt,
    destination: sealVisibleText(image.destination),
    assetId: image.assetId,
  };
}
