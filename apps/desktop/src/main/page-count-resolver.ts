import type { AppStorage } from "@oi/platform-node";

import type { PageExtractor } from "./ingest-local-types.js";

export type PageCountResolver = {
  readonly recorded: (documentId: string) => number | undefined;
  readonly resolve: (documentId: string) => Promise<number | undefined>;
  readonly remember: (documentId: string, pageCount: number) => void;
};

export function createPageCountResolver(input: {
  readonly storage: AppStorage | null;
  readonly extractor: PageExtractor;
}): PageCountResolver {
  const remembered = new Map<string, number>();
  ensurePageCountTable(input.storage);
  return {
    recorded(documentId) {
      return recordedCount(input.storage, remembered, documentId);
    },
    remember(documentId, pageCount) {
      persistCount(input.storage, remembered, documentId, pageCount);
    },
    async resolve(documentId) {
      const known = recordedCount(input.storage, remembered, documentId);
      if (known !== undefined) {
        return known;
      }
      await input.extractor.extract({
        documentId,
        page: 1,
      });
      return recordedCount(input.storage, remembered, documentId);
    },
  };
}

function recordedCount(
  storage: AppStorage | null,
  remembered: Map<string, number>,
  documentId: string,
): number | undefined {
  const held = remembered.get(documentId);
  if (held !== undefined) {
    return held;
  }
  const stored = readStoredCount(storage, documentId);
  if (stored !== undefined) {
    remembered.set(documentId, stored);
  }
  return stored;
}

function persistCount(
  storage: AppStorage | null,
  remembered: Map<string, number>,
  documentId: string,
  pageCount: number,
): void {
  if (!isPageCount(pageCount) || documentId.length === 0) {
    return;
  }
  remembered.set(documentId, pageCount);
  if (storage === null) {
    return;
  }
  try {
    storage.execute(
      `INSERT INTO ing_document_page_counts (document_id, page_count)
       VALUES (?, ?)
       ON CONFLICT(document_id) DO UPDATE SET page_count = excluded.page_count`,
      [documentId, pageCount],
    );
  } catch {
    return;
  }
}

function readStoredCount(
  storage: AppStorage | null,
  documentId: string,
): number | undefined {
  if (storage === null) {
    return undefined;
  }
  try {
    const row = storage.query(
      "SELECT page_count AS pageCount FROM ing_document_page_counts WHERE document_id = ?",
      [documentId],
    );
    const pageCount = row?.pageCount;
    return typeof pageCount === "number" && isPageCount(pageCount)
      ? pageCount
      : undefined;
  } catch {
    return undefined;
  }
}

function ensurePageCountTable(storage: AppStorage | null): void {
  if (storage === null) {
    return;
  }
  storage.execute(`CREATE TABLE IF NOT EXISTS ing_document_page_counts (
    document_id TEXT PRIMARY KEY CHECK (length(document_id) >= 1),
    page_count INTEGER NOT NULL CHECK (page_count >= 1)
  )`);
}

function isPageCount(pageCount: number): boolean {
  return Number.isInteger(pageCount) && pageCount >= 1;
}
