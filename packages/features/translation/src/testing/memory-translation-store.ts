import type { StoredTranslationBlock } from "@oi/contracts";

import type {
  TranslationCacheEntry,
  TranslationStore,
} from "../application/ports/translation-store.js";

export function createMemoryTranslationStore(): TranslationStore {
  const blocks = new Map<string, StoredTranslationBlock>();
  const cache = new Map<string, TranslationCacheEntry>();
  return {
    readBlock(documentId, revisionId, sourceBlockId, version) {
      return blocks.get(
        blockKey(documentId, revisionId, sourceBlockId, version),
      );
    },
    listBlockVersions(documentId, revisionId, sourceBlockId) {
      return [...blocks.values()]
        .filter(
          (block) =>
            block.documentId === documentId &&
            block.revisionId === revisionId &&
            block.sourceBlockId === sourceBlockId,
        )
        .sort((left, right) => left.version - right.version);
    },
    listRevisionBlocks(documentId, revisionId) {
      return [...blocks.values()].filter(
        (block) =>
          block.documentId === documentId && block.revisionId === revisionId,
      );
    },
    writeBlock(block) {
      blocks.set(
        blockKey(
          block.documentId,
          block.revisionId,
          block.sourceBlockId,
          block.version,
        ),
        block,
      );
    },
    readCache(cacheKey) {
      return cache.get(cacheKey);
    },
    writeCache(entry) {
      cache.set(entry.cacheKey, entry);
    },
  };
}

function blockKey(
  documentId: string,
  revisionId: string,
  sourceBlockId: string,
  version: number,
): string {
  return `${documentId}\0${revisionId}\0${sourceBlockId}\0${String(version)}`;
}
