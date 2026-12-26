import type { AppStorage } from "@oi/platform-node";

import type { PageAdopter, PageExtractor } from "./ingest-local-types.js";

export type PageCountResolver = {
  readonly recorded: (documentId: string) => number | undefined;
  readonly resolve: (documentId: string) => Promise<number | undefined>;
  readonly remember: (documentId: string, pageCount: number) => void;
};

export function createPageCountResolver(input: {
  readonly storage: AppStorage | null;
  readonly adopter: PageAdopter;
  readonly extractor: PageExtractor;
}): PageCountResolver {
  const remembered = new Map<string, number>();
  return {
    recorded(documentId) {
      return recordedCount(input, remembered, documentId);
    },
    remember(documentId, pageCount) {
      if (isPageCount(pageCount)) {
        remembered.set(documentId, pageCount);
      }
    },
    async resolve(documentId) {
      const known = recordedCount(input, remembered, documentId);
      if (known !== undefined) {
        return known;
      }
      const extracted = await input.extractor.extract({
        documentId,
        page: 1,
      });
      if (extracted.ok) {
        const known = recordedCount(input, remembered, documentId);
        if (known !== undefined) {
          return known;
        }
      }
      return recordedCount(input, remembered, documentId);
    },
  };
}

function recordedCount(
  input: {
    readonly storage: AppStorage | null;
    readonly adopter: PageAdopter;
  },
  remembered: ReadonlyMap<string, number>,
  documentId: string,
): number | undefined {
  const held = remembered.get(documentId);
  if (held !== undefined) {
    return held;
  }
  const adopted = maxAdoptedPage(input.adopter, documentId);
  const facts = maxFactsPage(input.storage, documentId);
  return maxCount(adopted, facts);
}

function maxAdoptedPage(
  adopter: PageAdopter,
  documentId: string,
): number | undefined {
  const listed = adopter.listAdopted(documentId);
  if (!listed.ok || listed.value.length === 0) {
    return undefined;
  }
  return listed.value.reduce(
    (max, page) => (page.page > max ? page.page : max),
    0,
  );
}

function maxFactsPage(
  storage: AppStorage | null,
  documentId: string,
): number | undefined {
  if (storage === null) {
    return undefined;
  }
  try {
    const row = storage.query(
      "SELECT MAX(page) AS page FROM ing_page_facts WHERE document_id = ?",
      [documentId],
    );
    const page = row?.page;
    return typeof page === "number" && isPageCount(page) ? page : undefined;
  } catch {
    return undefined;
  }
}

function maxCount(
  left: number | undefined,
  right: number | undefined,
): number | undefined {
  if (left === undefined) {
    return right;
  }
  if (right === undefined) {
    return left;
  }
  return left > right ? left : right;
}

function isPageCount(pageCount: number): boolean {
  return Number.isInteger(pageCount) && pageCount >= 1;
}
