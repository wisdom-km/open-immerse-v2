import type {
  NormalizedBBox,
  WholePageBlock,
  WholePageBlockKind,
  WholePageRecognition,
} from "@oi/contracts";

const KIND_CODE: Record<WholePageBlockKind, string> = {
  paragraph: "t",
  heading: "h",
  formula_inline: "m",
  formula_display: "m",
  figure: "g",
  table: "g",
  caption: "c",
  other: "o",
};

const BBOX_QUANTUM = 1000;

export function normalizeSeedText(value: string): string {
  return value.normalize("NFKC").replace(/\s+/g, " ").trim();
}

export function quantizeBBox(bbox: NormalizedBBox): string {
  return [
    quantizeUnit(bbox.x),
    quantizeUnit(bbox.y),
    quantizeUnit(bbox.width),
    quantizeUnit(bbox.height),
  ].join(",");
}

export function fnv1a36(seed: string): string {
  let hash = 0x811c9dc5;
  for (let index = 0; index < seed.length; index += 1) {
    hash ^= seed.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36);
}

export function assignStableBlockIds(
  recognition: WholePageRecognition,
): WholePageRecognition {
  const seen = new Map<string, number>();
  const blocks = recognition.blocks.map((block) => {
    const base = stableBlockId(recognition.page, block, 1);
    const next = (seen.get(base) ?? 0) + 1;
    seen.set(base, next);
    return { ...block, blockId: collisionId(base, next) };
  });
  return { page: recognition.page, blocks };
}

export function stableBlockId(
  page: number,
  block: WholePageBlock,
  collisionIndex: number,
): string {
  const base = `b1-p${String(page)}-${KIND_CODE[block.kind]}${fnv1a36(
    blockSeed(page, block),
  )}`;
  return collisionId(base, collisionIndex);
}

function collisionId(base: string, collisionIndex: number): string {
  if (collisionIndex <= 1) {
    return base;
  }
  return `${base}-${String(collisionIndex)}`;
}

function blockSeed(page: number, block: WholePageBlock): string {
  const box = block.bbox === null ? "nobox" : quantizeBBox(block.bbox);
  return `${String(page)}|${block.kind}|${contentSeed(block)}|${box}`;
}

function contentSeed(block: WholePageBlock): string {
  if (block.text !== null && block.text.length > 0) {
    return `t:${normalizeSeedText(block.text)}`;
  }
  if (block.latex !== null && block.latex.length > 0) {
    return `l:${normalizeSeedText(block.latex)}`;
  }
  return "empty";
}

function quantizeUnit(value: number): string {
  return String(Math.round(value * BBOX_QUANTUM));
}
