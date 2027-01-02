import type {
  ContentAnchor,
  DocumentId,
  Note,
  NoteAnchorStatus,
  NoteId,
  QuoteLocator,
} from "@oi/contracts";

const DOCUMENT_ID = /^[0-9a-f]{64}$/;
const TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/;

export type NoteDraft = Readonly<{
  documentId: string;
  anchor: ContentAnchor;
  quote: string;
  body: string;
  tags: readonly string[];
}>;

export type NotePatch = Readonly<{
  body?: string;
  tags?: readonly string[];
}>;

export function parseDocumentId(value: string): DocumentId | undefined {
  if (!DOCUMENT_ID.test(value)) {
    return undefined;
  }
  return value as DocumentId;
}

export function parseNoteId(value: string): NoteId | undefined {
  if (value.length === 0) {
    return undefined;
  }
  return value as NoteId;
}

export function parseTimestamp(value: string): string | undefined {
  if (!TIMESTAMP.test(value)) {
    return undefined;
  }
  return value;
}

export function formatUtc(nowMs: number): string | undefined {
  if (!Number.isFinite(nowMs)) {
    return undefined;
  }
  return parseTimestamp(new Date(nowMs).toISOString());
}

export function parseTags(tags: readonly string[]): string[] | undefined {
  const parsed: string[] = [];
  for (const tag of tags) {
    if (typeof tag !== "string") {
      return undefined;
    }
    parsed.push(tag);
  }
  return parsed;
}

export function parseQuoteLocator(
  quote: QuoteLocator,
): QuoteLocator | undefined {
  if (quote.exact.length === 0) {
    return undefined;
  }
  return quote;
}

export function parseAnchor(
  anchor: ContentAnchor,
  documentId: DocumentId,
): ContentAnchor | undefined {
  if (anchor.documentId !== documentId) {
    return undefined;
  }
  if (parseDocumentId(anchor.documentId) === undefined) {
    return undefined;
  }
  if (anchor.revisionId.length === 0) {
    return undefined;
  }
  if (!Number.isInteger(anchor.page) || anchor.page < 1) {
    return undefined;
  }
  if (anchor.blockId !== null && anchor.blockId.length === 0) {
    return undefined;
  }
  if (parseQuoteLocator(anchor.quote) === undefined) {
    return undefined;
  }
  return anchor;
}

export function createNoteRecord(input: {
  readonly id: NoteId;
  readonly draft: NoteDraft;
  readonly now: string;
}): Note | undefined {
  const documentId = parseDocumentId(input.draft.documentId);
  if (documentId === undefined) {
    return undefined;
  }
  const anchor = parseAnchor(input.draft.anchor, documentId);
  if (anchor === undefined) {
    return undefined;
  }
  if (input.draft.quote.length === 0) {
    return undefined;
  }
  const tags = parseTags(input.draft.tags);
  if (tags === undefined || parseTimestamp(input.now) === undefined) {
    return undefined;
  }
  return {
    id: input.id,
    documentId,
    anchor,
    quote: input.draft.quote,
    body: input.draft.body,
    tags,
    anchorStatus: "anchored",
    createdAt: input.now,
    updatedAt: input.now,
  };
}

export function updateNoteRecord(
  note: Note,
  patch: NotePatch,
  now: string,
): Note | undefined {
  if (parseTimestamp(now) === undefined) {
    return undefined;
  }
  const tags = patch.tags === undefined ? note.tags : parseTags(patch.tags);
  if (tags === undefined) {
    return undefined;
  }
  return {
    ...note,
    body: patch.body === undefined ? note.body : patch.body,
    tags,
    updatedAt: now,
  };
}

export function withAnchorStatus(
  note: Note,
  status: NoteAnchorStatus,
  anchor: ContentAnchor,
  now: string,
): Note | undefined {
  if (parseTimestamp(now) === undefined) {
    return undefined;
  }
  if (parseAnchor(anchor, note.documentId) === undefined) {
    return undefined;
  }
  return {
    ...note,
    anchor,
    quote: note.quote,
    anchorStatus: status,
    updatedAt: now,
  };
}

export function noteInvariantsHold(note: Note): boolean {
  if (parseNoteId(note.id) === undefined) {
    return false;
  }
  if (parseDocumentId(note.documentId) === undefined) {
    return false;
  }
  if (parseAnchor(note.anchor, note.documentId) === undefined) {
    return false;
  }
  if (note.quote.length === 0) {
    return false;
  }
  if (parseTags(note.tags) === undefined) {
    return false;
  }
  return (
    parseTimestamp(note.createdAt) !== undefined &&
    parseTimestamp(note.updatedAt) !== undefined
  );
}
