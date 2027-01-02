import type { ContentAnchor, Note, NormalizedBBox } from "@oi/contracts";

export type ReanchorBlock = Readonly<{
  page: number;
  revisionId: string;
  blockId: string;
  text: string;
  bbox: NormalizedBBox | null;
}>;

export type ReanchorDecision =
  | Readonly<{
      kind: "relocated";
      anchor: ContentAnchor;
    }>
  | Readonly<{
      kind: "needs_reanchor";
    }>;

const PAGE_WINDOW = 1;

export function decideReanchor(
  note: Note,
  blocks: readonly ReanchorBlock[],
): ReanchorDecision {
  const window = blocks.filter((block) =>
    inWindow(note.anchor.page, block.page),
  );
  const byId = uniqueBlockId(note, window);
  if (byId !== undefined) {
    return relocated(note, byId);
  }
  const byQuote = uniqueQuote(note, window);
  if (byQuote !== undefined) {
    return relocated(note, byQuote);
  }
  return { kind: "needs_reanchor" };
}

export function applyReanchor(
  note: Note,
  blocks: readonly ReanchorBlock[],
): Pick<Note, "anchor" | "anchorStatus" | "quote"> {
  const decision = decideReanchor(note, blocks);
  if (decision.kind === "relocated") {
    return {
      anchor: decision.anchor,
      anchorStatus: "anchored",
      quote: note.quote,
    };
  }
  return {
    anchor: note.anchor,
    anchorStatus: "needs_reanchor",
    quote: note.quote,
  };
}

function inWindow(origin: number, page: number): boolean {
  return Math.abs(page - origin) <= PAGE_WINDOW;
}

function uniqueBlockId(
  note: Note,
  blocks: readonly ReanchorBlock[],
): ReanchorBlock | undefined {
  const blockId = note.anchor.blockId;
  if (blockId === null) {
    return undefined;
  }
  const hits = blocks.filter((block) => block.blockId === blockId);
  if (hits.length !== 1) {
    return undefined;
  }
  const hit = hits[0];
  if (hit === undefined) {
    return undefined;
  }
  if (
    !hit.text.includes(note.anchor.quote.exact) &&
    !hit.text.includes(note.quote)
  ) {
    return undefined;
  }
  return hit;
}

function uniqueQuote(
  note: Note,
  blocks: readonly ReanchorBlock[],
): ReanchorBlock | undefined {
  const scored = blocks
    .map((block) => ({ block, score: quoteScore(note, block) }))
    .filter((row) => row.score > 0)
    .sort((left, right) => right.score - left.score);
  const best = scored[0];
  if (best === undefined) {
    return undefined;
  }
  const second = scored[1];
  if (second !== undefined && second.score === best.score) {
    return undefined;
  }
  if (!best.block.text.includes(note.anchor.quote.exact)) {
    return undefined;
  }
  return best.block;
}

function quoteScore(note: Note, block: ReanchorBlock): number {
  const exact = note.anchor.quote.exact;
  if (!block.text.includes(exact) && !note.quote.includes(exact)) {
    if (!block.text.includes(note.quote)) {
      return 0;
    }
  }
  if (!block.text.includes(exact) && !block.text.includes(note.quote)) {
    return 0;
  }
  let score = 10;
  if (block.page === note.anchor.page) {
    score += 8;
  }
  if (block.text.includes(exact)) {
    score += 20;
  }
  const prefix = note.anchor.quote.prefix;
  const suffix = note.anchor.quote.suffix;
  if (
    prefix !== undefined &&
    prefix.length > 0 &&
    block.text.includes(prefix)
  ) {
    score += 6;
  }
  if (
    suffix !== undefined &&
    suffix.length > 0 &&
    block.text.includes(suffix)
  ) {
    score += 6;
  }
  return score;
}

function relocated(note: Note, block: ReanchorBlock): ReanchorDecision {
  return {
    kind: "relocated",
    anchor: {
      documentId: note.documentId,
      revisionId: block.revisionId as ContentAnchor["revisionId"],
      page: block.page,
      blockId: block.blockId as NonNullable<ContentAnchor["blockId"]>,
      quote: note.anchor.quote,
      bbox: block.bbox,
      sourceTextHash: note.anchor.sourceTextHash,
    },
  };
}
