import type { ContentAnchor, Note, NormalizedBBox } from "@oi/contracts";

export type ReanchorBlock = Readonly<{
  page: number;
  revisionId: string;
  blockId: string;
  text: string;
  bbox: NormalizedBBox | null;
  translationText?: string;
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
  const byId = uniqueBlockId(note, window, blocks);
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

export function quoteOccurs(text: string, quote: string): boolean {
  const needle = quote.trim();
  if (needle.length === 0) {
    return false;
  }
  const lead = needle[0] ?? "";
  const tail = needle[needle.length - 1] ?? "";
  let from = 0;
  while (from <= text.length - needle.length) {
    const at = text.indexOf(needle, from);
    if (at < 0) {
      return false;
    }
    const before = at === 0 ? "" : (text[at - 1] ?? "");
    const after = text[at + needle.length] ?? "";
    const leftOk = !isWordChar(lead) || !isWordChar(before);
    const rightOk = !isWordChar(tail) || !isWordChar(after);
    if (leftOk && rightOk) {
      return true;
    }
    from = at + 1;
  }
  return false;
}

function inWindow(origin: number, page: number): boolean {
  return Math.abs(page - origin) <= PAGE_WINDOW;
}

function uniqueBlockId(
  note: Note,
  window: readonly ReanchorBlock[],
  allBlocks: readonly ReanchorBlock[],
): ReanchorBlock | undefined {
  const blockId = note.anchor.blockId;
  if (blockId === null) {
    return undefined;
  }
  const hits = window.filter(
    (block) => block.blockId === blockId && block.page === note.anchor.page,
  );
  if (hits.length !== 1) {
    return undefined;
  }
  const hit = hits[0];
  if (hit === undefined) {
    return undefined;
  }
  if (quoteMatchesBlock(note, hit)) {
    return hit;
  }
  if (!translationWasProvided(allBlocks)) {
    return hit;
  }
  return undefined;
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
  if (!quoteOccursInBlock(best.block, note.anchor.quote.exact)) {
    return undefined;
  }
  return best.block;
}

function quoteScore(note: Note, block: ReanchorBlock): number {
  const exact = note.anchor.quote.exact;
  if (
    !quoteOccursInBlock(block, exact) &&
    !quoteOccursInBlock(block, note.quote)
  ) {
    return 0;
  }
  let score = 10;
  if (block.page === note.anchor.page) {
    score += 8;
  }
  if (quoteOccursInBlock(block, exact)) {
    score += 20;
  }
  const prefix = note.anchor.quote.prefix;
  const suffix = note.anchor.quote.suffix;
  if (
    prefix !== undefined &&
    prefix.trim().length > 0 &&
    quoteOccursInBlock(block, prefix)
  ) {
    score += 6;
  }
  if (
    suffix !== undefined &&
    suffix.trim().length > 0 &&
    quoteOccursInBlock(block, suffix)
  ) {
    score += 6;
  }
  return score;
}

function quoteMatchesBlock(note: Note, block: ReanchorBlock): boolean {
  return (
    quoteOccursInBlock(block, note.anchor.quote.exact) ||
    quoteOccursInBlock(block, note.quote)
  );
}

function quoteOccursInBlock(block: ReanchorBlock, quote: string): boolean {
  if (quoteOccurs(block.text, quote)) {
    return true;
  }
  const translation = block.translationText;
  return translation !== undefined && quoteOccurs(translation, quote);
}

function translationWasProvided(blocks: readonly ReanchorBlock[]): boolean {
  return blocks.some((block) => block.translationText !== undefined);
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

function isWordChar(value: string): boolean {
  return /^[A-Za-z0-9_]$/.test(value);
}
