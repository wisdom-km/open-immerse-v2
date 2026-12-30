import type { AppStorage } from "@oi/platform-node";

export type PageCountStore = {
  readonly read: (documentId: string) => number | undefined;
  readonly write: (documentId: string, pageCount: number) => void;
};

export function createSqlitePageCountStore(
  storage: AppStorage,
): PageCountStore {
  return {
    read(documentId) {
      const row = storage.query(
        "SELECT page_count AS pageCount FROM ing_document_page_counts WHERE document_id = ?",
        [documentId],
      );
      const pageCount = row?.pageCount;
      return typeof pageCount === "number" && isPageCount(pageCount)
        ? pageCount
        : undefined;
    },
    write(documentId, pageCount) {
      storage.execute(
        `INSERT INTO ing_document_page_counts (document_id, page_count)
         VALUES (?, ?)
         ON CONFLICT(document_id) DO UPDATE SET page_count = excluded.page_count`,
        [documentId, pageCount],
      );
    },
  };
}

function isPageCount(pageCount: number): boolean {
  return Number.isInteger(pageCount) && pageCount >= 1;
}
