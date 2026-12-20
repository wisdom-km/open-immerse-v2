import type { AppStorage, SqlValue } from "@oi/platform-node";

import type {
  AdoptedPage,
  AlignedWholePageBlock,
  BboxAlignKind,
  NormalizedBBox,
  WholePageBlockKind,
} from "../domain/accepted-revision.js";
import { documentFailure } from "../domain/document-failure.js";
import type { DocumentRepository } from "../application/ports/document-repository.js";

const PAGE_COLUMNS =
  "document_id, page, revision_id, content_digest, adopted_at";
const BLOCK_COLUMNS =
  "block_id, order_index, kind, text, latex, bbox_json, aligned_bbox_json, alignment";

const KINDS: readonly WholePageBlockKind[] = [
  "paragraph",
  "heading",
  "formula_inline",
  "formula_display",
  "figure",
  "table",
  "caption",
  "other",
];

const ALIGNMENTS: readonly BboxAlignKind[] = [
  "aligned",
  "page_level",
  "unaligned",
];

export function createSqliteDocumentRepository(
  storage: AppStorage,
): DocumentRepository {
  return {
    readAdoptedPage(documentId, page) {
      return readAdoptedPage(storage, documentId, page);
    },
    writeAdoptedPage(record) {
      return writeAdoptedPage(storage, record);
    },
    listAdoptedPages(documentId) {
      return listAdoptedPages(storage, documentId);
    },
  };
}

function readAdoptedPage(
  storage: AppStorage,
  documentId: string,
  page: number,
): ReturnType<DocumentRepository["readAdoptedPage"]> {
  try {
    const row = storage.query(
      `SELECT ${PAGE_COLUMNS} FROM doc_adopted_pages WHERE document_id = ? AND page = ?`,
      [documentId, page],
    );
    if (row === undefined) {
      return { ok: true, value: null };
    }
    return hydratePage(storage, row);
  } catch {
    return { ok: false, error: documentFailure("rejected") };
  }
}

function listAdoptedPages(
  storage: AppStorage,
  documentId: string,
): ReturnType<DocumentRepository["listAdoptedPages"]> {
  try {
    const rows = storage.queryAll(
      `SELECT ${PAGE_COLUMNS} FROM doc_adopted_pages WHERE document_id = ? ORDER BY page ASC`,
      [documentId],
    );
    const pages: AdoptedPage[] = [];
    for (const row of rows) {
      const hydrated = hydratePage(storage, row);
      if (!hydrated.ok) {
        return hydrated;
      }
      if (hydrated.value !== null) {
        pages.push(hydrated.value);
      }
    }
    return { ok: true, value: pages };
  } catch {
    return { ok: false, error: documentFailure("rejected") };
  }
}

function writeAdoptedPage(
  storage: AppStorage,
  record: AdoptedPage,
): ReturnType<DocumentRepository["writeAdoptedPage"]> {
  try {
    storage.transaction(() => {
      replacePage(storage, record);
    });
    return { ok: true, value: record };
  } catch {
    return { ok: false, error: documentFailure("rejected") };
  }
}

function replacePage(storage: AppStorage, record: AdoptedPage): void {
  storage.execute(
    "DELETE FROM doc_adopted_blocks WHERE document_id = ? AND page = ?",
    [record.documentId, record.page],
  );
  storage.execute(
    `INSERT INTO doc_adopted_pages (document_id, page, revision_id, content_digest, adopted_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(document_id, page) DO UPDATE SET
       revision_id = excluded.revision_id,
       content_digest = excluded.content_digest,
       adopted_at = excluded.adopted_at`,
    [
      record.documentId,
      record.page,
      record.revisionId,
      record.contentDigest,
      new Date().toISOString(),
    ],
  );
  record.blocks.forEach((block, index) => {
    insertBlock(storage, record, block, index);
  });
}

function insertBlock(
  storage: AppStorage,
  record: AdoptedPage,
  block: AlignedWholePageBlock,
  orderIndex: number,
): void {
  storage.execute(
    `INSERT INTO doc_adopted_blocks (
      document_id, page, block_id, order_index, kind, text, latex,
      bbox_json, aligned_bbox_json, alignment
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      record.documentId,
      record.page,
      block.blockId,
      orderIndex,
      block.kind,
      block.text,
      block.latex,
      jsonBox(block.bbox),
      jsonBox(block.alignedBBox),
      block.alignment,
    ],
  );
}

function hydratePage(
  storage: AppStorage,
  row: Record<string, unknown>,
): ReturnType<DocumentRepository["readAdoptedPage"]> {
  const documentId = readString(row.document_id);
  const page = readPage(row.page);
  const revisionId = readString(row.revision_id);
  const contentDigest = readString(row.content_digest);
  if (
    documentId === undefined ||
    page === undefined ||
    revisionId === undefined ||
    contentDigest === undefined
  ) {
    return { ok: false, error: documentFailure("rejected") };
  }
  const blocks = readBlocks(storage, documentId, page);
  if (blocks === undefined) {
    return { ok: false, error: documentFailure("rejected") };
  }
  return {
    ok: true,
    value: { documentId, page, revisionId, contentDigest, blocks },
  };
}

function readBlocks(
  storage: AppStorage,
  documentId: string,
  page: number,
): AlignedWholePageBlock[] | undefined {
  const rows = storage.queryAll(
    `SELECT ${BLOCK_COLUMNS} FROM doc_adopted_blocks
     WHERE document_id = ? AND page = ? ORDER BY order_index ASC`,
    [documentId, page],
  );
  const blocks: AlignedWholePageBlock[] = [];
  for (const row of rows) {
    const block = parseBlock(row);
    if (block === undefined) {
      return undefined;
    }
    blocks.push(block);
  }
  return blocks;
}

function parseBlock(
  row: Record<string, unknown>,
): AlignedWholePageBlock | undefined {
  const blockId = readString(row.block_id);
  const kind = readKind(row.kind);
  const text = readNullableString(row.text);
  const latex = readNullableString(row.latex);
  const bbox = readBox(row.bbox_json);
  const alignedBBox = readBox(row.aligned_bbox_json);
  const alignment = readAlignment(row.alignment);
  if (
    blockId === undefined ||
    kind === undefined ||
    text === undefined ||
    latex === undefined ||
    bbox === undefined ||
    alignedBBox === undefined ||
    alignment === undefined
  ) {
    return undefined;
  }
  return { blockId, kind, text, latex, bbox, alignedBBox, alignment };
}

function jsonBox(box: NormalizedBBox | null): SqlValue {
  if (box === null) {
    return null;
  }
  return JSON.stringify(box);
}

function readBox(value: unknown): NormalizedBBox | null | undefined {
  if (value === null) {
    return null;
  }
  if (typeof value !== "string") {
    return undefined;
  }
  return parseBox(value);
}

function parseBox(value: string): NormalizedBBox | undefined {
  try {
    const parsed: unknown = JSON.parse(value);
    return asBox(parsed);
  } catch {
    return undefined;
  }
}

function asBox(value: unknown): NormalizedBBox | undefined {
  if (typeof value !== "object" || value === null) {
    return undefined;
  }
  const record = value as Record<string, unknown>;
  const x = readUnit(record.x);
  const y = readUnit(record.y);
  const width = readUnit(record.width);
  const height = readUnit(record.height);
  if (
    x === undefined ||
    y === undefined ||
    width === undefined ||
    height === undefined
  ) {
    return undefined;
  }
  return { x, y, width, height };
}

function readKind(value: unknown): WholePageBlockKind | undefined {
  if (typeof value !== "string") {
    return undefined;
  }
  return KINDS.find((kind) => kind === value);
}

function readAlignment(value: unknown): BboxAlignKind | undefined {
  if (typeof value !== "string") {
    return undefined;
  }
  return ALIGNMENTS.find((kind) => kind === value);
}

function readString(value: unknown): string | undefined {
  if (typeof value !== "string" || value.length === 0) {
    return undefined;
  }
  return value;
}

function readNullableString(value: unknown): string | null | undefined {
  if (value === null) {
    return null;
  }
  if (typeof value !== "string") {
    return undefined;
  }
  return value;
}

function readPage(value: unknown): number | undefined {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 1) {
    return undefined;
  }
  return value;
}

function readUnit(value: unknown): number | undefined {
  if (typeof value !== "number" || value < 0 || value > 1) {
    return undefined;
  }
  return value;
}
