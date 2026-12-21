export type CropSpan = Readonly<{ start: number; end: number }>;

export type TranslationCropRef =
  | Readonly<{
      fragmentId: string;
      at: number;
      display: "inline" | "block";
      kind: "crop";
      assetId: string;
    }>
  | Readonly<{
      fragmentId: string;
      at: number;
      display: "inline" | "block";
      kind: "page_link";
      page: number;
    }>;

type InlineNode = Readonly<{
  t: string;
  src: CropSpan;
  v?: string;
  c?: readonly InlineNode[];
}>;

type ListItem = Readonly<{
  blocks: readonly BlockNode[];
  src: CropSpan;
  checked?: boolean;
}>;

type BlockNode = Readonly<{
  t: string;
  src: CropSpan;
  inline?: readonly InlineNode[];
  blocks?: readonly BlockNode[];
  items?: readonly ListItem[];
  crop?: unknown;
}>;

type MdDoc = Readonly<{
  blocks: readonly BlockNode[];
}>;

/** 在 `at` 处插入裁图或占位块；契约里裁图是块节点，所以会拆开所在段落。 */
export function insertFormulaCrops<D extends MdDoc>(
  doc: D,
  crops: readonly TranslationCropRef[],
): D {
  if (crops.length === 0) {
    return doc;
  }
  const ordered = crops
    .map((crop, index) => ({ crop, index }))
    .sort(
      (left, right) => right.crop.at - left.crop.at || right.index - left.index,
    )
    .map((item) => item.crop);
  let blocks = doc.blocks;
  for (const crop of ordered) {
    blocks = insertIntoBlocks(blocks, crop);
  }
  return { ...doc, blocks };
}

function insertIntoBlocks(
  blocks: readonly BlockNode[],
  crop: TranslationCropRef,
): readonly BlockNode[] {
  if (blocks.length === 0) {
    return [cropBlock(crop)];
  }
  const next: BlockNode[] = [];
  let inserted = false;
  for (const block of blocks) {
    if (!inserted && contains(block.src, crop.at)) {
      next.push(...splitBlock(block, crop));
      inserted = true;
      continue;
    }
    next.push(block);
  }
  if (!inserted) {
    return insertByOffset(blocks, crop);
  }
  return next;
}

function insertByOffset(
  blocks: readonly BlockNode[],
  crop: TranslationCropRef,
): readonly BlockNode[] {
  const next: BlockNode[] = [];
  let inserted = false;
  for (const block of blocks) {
    if (!inserted && crop.at <= block.src.start) {
      next.push(cropBlock(crop));
      inserted = true;
    }
    next.push(block);
  }
  if (!inserted) {
    next.push(cropBlock(crop));
  }
  return next;
}

function splitBlock(
  block: BlockNode,
  crop: TranslationCropRef,
): readonly BlockNode[] {
  if (block.t === "paragraph" || block.t === "heading") {
    return splitInlineBlock(block, crop);
  }
  if (block.t === "quote" || block.t === "footnote_def") {
    return [
      {
        ...block,
        blocks: insertIntoBlocks(block.blocks ?? [], crop),
      },
    ];
  }
  if (block.t === "list") {
    return [
      {
        ...block,
        items: (block.items ?? []).map((item) =>
          contains(item.src, crop.at)
            ? { ...item, blocks: insertIntoBlocks(item.blocks, crop) }
            : item,
        ),
      },
    ];
  }
  if (crop.at <= block.src.start) {
    return [cropBlock(crop), block];
  }
  return [block, cropBlock(crop)];
}

function splitInlineBlock(
  block: BlockNode,
  crop: TranslationCropRef,
): readonly BlockNode[] {
  const inline = block.inline ?? [];
  const split = splitInline(inline, crop.at);
  const parts: BlockNode[] = [];
  if (split.left.length > 0) {
    parts.push({
      ...block,
      inline: split.left,
      src: spanOf(split.left, block.src.start, crop.at),
    });
  }
  parts.push(cropBlock(crop));
  if (split.right.length > 0) {
    parts.push({
      ...block,
      inline: split.right,
      src: spanOf(split.right, crop.at, block.src.end),
    });
  }
  return parts;
}

function splitInline(
  inline: readonly InlineNode[],
  at: number,
): Readonly<{ left: readonly InlineNode[]; right: readonly InlineNode[] }> {
  const left: InlineNode[] = [];
  const right: InlineNode[] = [];
  for (const node of inline) {
    if (node.src.end <= at) {
      left.push(node);
      continue;
    }
    if (node.src.start >= at) {
      right.push(node);
      continue;
    }
    const pieces = splitInlineNode(node, at);
    left.push(...pieces.left);
    right.push(...pieces.right);
  }
  return { left, right };
}

function splitInlineNode(
  node: InlineNode,
  at: number,
): Readonly<{ left: readonly InlineNode[]; right: readonly InlineNode[] }> {
  if (node.t === "text" && node.v !== undefined) {
    return splitText(node, at);
  }
  if (node.c !== undefined) {
    const nested = splitInline(node.c, at);
    return {
      left:
        nested.left.length === 0
          ? []
          : [
              {
                ...node,
                c: nested.left,
                src: spanOf(nested.left, node.src.start, at),
              },
            ],
      right:
        nested.right.length === 0
          ? []
          : [
              {
                ...node,
                c: nested.right,
                src: spanOf(nested.right, at, node.src.end),
              },
            ],
    };
  }
  if (at - node.src.start <= node.src.end - at) {
    return { left: [], right: [node] };
  }
  return { left: [node], right: [] };
}

function splitText(
  node: InlineNode,
  at: number,
): Readonly<{ left: readonly InlineNode[]; right: readonly InlineNode[] }> {
  const text = node.v ?? "";
  const offset = Math.max(0, Math.min(text.length, at - node.src.start));
  const leftText = text.slice(0, offset);
  const rightText = text.slice(offset);
  return {
    left:
      leftText.length === 0
        ? []
        : [{ ...node, v: leftText, src: { start: node.src.start, end: at } }],
    right:
      rightText.length === 0
        ? []
        : [{ ...node, v: rightText, src: { start: at, end: node.src.end } }],
  };
}

function cropBlock(crop: TranslationCropRef): BlockNode {
  const src = { start: crop.at, end: crop.at };
  if (crop.kind === "page_link") {
    return {
      t: "formula_crop",
      src,
      crop: {
        type: "formula_crop",
        display: crop.display,
        kind: "page_link",
        page: crop.page,
        fragmentId: crop.fragmentId,
      },
    };
  }
  return {
    t: "formula_crop",
    src,
    crop: {
      type: "formula_crop",
      display: crop.display,
      assetId: crop.assetId,
      fragmentId: crop.fragmentId,
    },
  };
}

function contains(span: CropSpan, at: number): boolean {
  return span.start <= at && at <= span.end;
}

function spanOf(
  nodes: readonly InlineNode[],
  fallbackStart: number,
  fallbackEnd: number,
): CropSpan {
  const first = nodes[0];
  const last = nodes[nodes.length - 1];
  if (first === undefined || last === undefined) {
    return { start: fallbackStart, end: fallbackEnd };
  }
  return { start: first.src.start, end: last.src.end };
}
