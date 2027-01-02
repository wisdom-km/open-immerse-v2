import type {
  ContentAnchor,
  DocumentId,
  Note,
  NoteAnchorStatus,
  NoteId,
  NormalizedBBox,
} from "@oi/contracts";

import {
  noteInvariantsHold,
  parseDocumentId,
  parseNoteId,
  parseTimestamp,
} from "../domain/note.js";

export const NOTE_COLUMNS =
  "id, document_id, revision_id, page, block_id, quote_exact, quote_prefix, quote_suffix, bbox_json, source_text_hash, quote, body, tags_json, anchor_status, created_at, updated_at";

export function noteValues(note: Note): readonly (string | number | null)[] {
  return [
    note.id,
    note.documentId,
    note.anchor.revisionId,
    note.anchor.page,
    note.anchor.blockId,
    note.anchor.quote.exact,
    note.anchor.quote.prefix ?? null,
    note.anchor.quote.suffix ?? null,
    note.anchor.bbox === null ? null : JSON.stringify(note.anchor.bbox),
    note.anchor.sourceTextHash,
    note.quote,
    note.body,
    JSON.stringify(note.tags),
    note.anchorStatus,
    note.createdAt,
    note.updatedAt,
  ];
}

export function noteFromRow(row: Record<string, unknown>): Note | undefined {
  const fields = readRowFields(row);
  if (fields === undefined) {
    return undefined;
  }
  const parsedId = parseNoteId(fields.id);
  const parsedDoc = parseDocumentId(fields.documentId);
  const tags = parseTagsJson(fields.tagsJson);
  if (
    parsedId === undefined ||
    parsedDoc === undefined ||
    tags === undefined ||
    parseTimestamp(fields.createdAt) === undefined ||
    parseTimestamp(fields.updatedAt) === undefined
  ) {
    return undefined;
  }
  const anchor = anchorFromRow(
    row,
    parsedDoc,
    fields.revisionId,
    fields.page,
    fields.quoteExact,
  );
  if (anchor === undefined) {
    return undefined;
  }
  const note: Note = {
    id: parsedId,
    documentId: parsedDoc,
    anchor,
    quote: fields.quote,
    body: fields.body,
    tags,
    anchorStatus: fields.status,
    createdAt: fields.createdAt,
    updatedAt: fields.updatedAt,
  };
  if (!noteInvariantsHold(note)) {
    return undefined;
  }
  return note;
}

type RowFields = Readonly<{
  id: string;
  documentId: string;
  revisionId: string;
  page: number;
  quoteExact: string;
  quote: string;
  body: string;
  tagsJson: string;
  status: NoteAnchorStatus;
  createdAt: string;
  updatedAt: string;
}>;

function readRowFields(row: Record<string, unknown>): RowFields | undefined {
  const id = asString(row["id"]);
  const documentId = asString(row["document_id"]);
  const revisionId = asString(row["revision_id"]);
  const page = asInt(row["page"]);
  const quoteExact = asString(row["quote_exact"]);
  const quote = asString(row["quote"]);
  const body = asString(row["body"]);
  const tagsJson = asString(row["tags_json"]);
  const status = asStatus(row["anchor_status"]);
  const createdAt = asString(row["created_at"]);
  const updatedAt = asString(row["updated_at"]);
  if (
    id === undefined ||
    documentId === undefined ||
    revisionId === undefined ||
    page === undefined ||
    quoteExact === undefined ||
    quote === undefined ||
    body === undefined ||
    tagsJson === undefined ||
    status === undefined ||
    createdAt === undefined ||
    updatedAt === undefined
  ) {
    return undefined;
  }
  return {
    id,
    documentId,
    revisionId,
    page,
    quoteExact,
    quote,
    body,
    tagsJson,
    status,
    createdAt,
    updatedAt,
  };
}

function anchorFromRow(
  row: Record<string, unknown>,
  documentId: DocumentId,
  revisionId: string,
  page: number,
  quoteExact: string,
): ContentAnchor | undefined {
  const prefix = optionalString(row["quote_prefix"]);
  const suffix = optionalString(row["quote_suffix"]);
  if (prefix === undefined || suffix === undefined) {
    return undefined;
  }
  const bbox = parseBBox(row["bbox_json"]);
  if (bbox === undefined) {
    return undefined;
  }
  const hash = optionalString(row["source_text_hash"]);
  if (hash === undefined) {
    return undefined;
  }
  const blockId = optionalString(row["block_id"]);
  if (blockId === undefined) {
    return undefined;
  }
  return {
    documentId,
    revisionId: revisionId as ContentAnchor["revisionId"],
    page,
    blockId:
      blockId === null
        ? null
        : (blockId as NonNullable<ContentAnchor["blockId"]>),
    quote: {
      exact: quoteExact,
      ...(prefix === null ? {} : { prefix }),
      ...(suffix === null ? {} : { suffix }),
    },
    bbox,
    sourceTextHash: hash,
  };
}

function parseTagsJson(raw: string): string[] | undefined {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return undefined;
    }
    const tags: string[] = [];
    for (const item of parsed) {
      if (typeof item !== "string") {
        return undefined;
      }
      tags.push(item);
    }
    return tags;
  } catch {
    return undefined;
  }
}

function parseBBox(raw: unknown): NormalizedBBox | null | undefined {
  if (raw === null) {
    return null;
  }
  if (typeof raw !== "string") {
    return undefined;
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isBBox(parsed)) {
      return undefined;
    }
    return parsed;
  } catch {
    return undefined;
  }
}

function isBBox(value: unknown): value is NormalizedBBox {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const box = value as Record<string, unknown>;
  return (
    typeof box["x"] === "number" &&
    typeof box["y"] === "number" &&
    typeof box["w"] === "number" &&
    typeof box["h"] === "number"
  );
}

function asString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function optionalString(value: unknown): string | null | undefined {
  if (value === null) {
    return null;
  }
  return typeof value === "string" ? value : undefined;
}

function asInt(value: unknown): number | undefined {
  return typeof value === "number" && Number.isInteger(value)
    ? value
    : undefined;
}

function asStatus(value: unknown): NoteAnchorStatus | undefined {
  if (value === "anchored" || value === "needs_reanchor") {
    return value;
  }
  return undefined;
}

export function asNoteId(value: string): NoteId | undefined {
  return parseNoteId(value);
}
