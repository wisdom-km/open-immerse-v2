import {
  applyIngestMigrations,
  createSqlitePageCountStore,
  type PageCountStore,
} from "@oi/feature-ingest/adapters";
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
  const store = openPageCountStore(input.storage);
  return {
    recorded(documentId) {
      return recordedCount(store, remembered, documentId);
    },
    remember(documentId, pageCount) {
      persistCount(store, remembered, documentId, pageCount);
    },
    async resolve(documentId) {
      const known = recordedCount(store, remembered, documentId);
      if (known !== undefined) {
        return known;
      }
      await input.extractor.extract({
        documentId,
        page: 1,
      });
      return recordedCount(store, remembered, documentId);
    },
  };
}

function recordedCount(
  store: PageCountStore | null,
  remembered: Map<string, number>,
  documentId: string,
): number | undefined {
  const held = remembered.get(documentId);
  if (held !== undefined) {
    return held;
  }
  const stored = readStoredCount(store, documentId);
  if (stored !== undefined) {
    remembered.set(documentId, stored);
  }
  return stored;
}

function persistCount(
  store: PageCountStore | null,
  remembered: Map<string, number>,
  documentId: string,
  pageCount: number,
): void {
  if (!isPageCount(pageCount) || documentId.length === 0) {
    return;
  }
  remembered.set(documentId, pageCount);
  if (store === null) {
    return;
  }
  try {
    store.write(documentId, pageCount);
  } catch {
    return;
  }
}

function readStoredCount(
  store: PageCountStore | null,
  documentId: string,
): number | undefined {
  if (store === null) {
    return undefined;
  }
  try {
    return store.read(documentId);
  } catch {
    return undefined;
  }
}

function openPageCountStore(storage: AppStorage | null): PageCountStore | null {
  if (storage === null) {
    return null;
  }
  applyIngestMigrations(storage);
  return createSqlitePageCountStore(storage);
}

function isPageCount(pageCount: number): boolean {
  return Number.isInteger(pageCount) && pageCount >= 1;
}
