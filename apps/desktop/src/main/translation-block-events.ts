import type { TranslationStore } from "@oi/feature-translation";

import type { ReadingEvents } from "./reading-events.js";

type StoredBlock = Parameters<TranslationStore["writeBlock"]>[0];

/** 把译文块落库映射为契约允许的 onBlockChanged 载荷。 */
export function observeTranslationStore(
  store: TranslationStore,
  events: ReadingEvents,
): TranslationStore {
  return {
    readBlock(documentId, revisionId, sourceBlockId, version) {
      return store.readBlock(documentId, revisionId, sourceBlockId, version);
    },
    listBlockVersions(documentId, revisionId, sourceBlockId) {
      return store.listBlockVersions(documentId, revisionId, sourceBlockId);
    },
    listRevisionBlocks(documentId, revisionId) {
      return store.listRevisionBlocks(documentId, revisionId);
    },
    writeBlock(block) {
      store.writeBlock(block);
      events.emitBlockChanged(blockChangedPayload(block));
    },
    readCache(cacheKey) {
      return store.readCache(cacheKey);
    },
    writeCache(entry) {
      store.writeCache(entry);
    },
  };
}

function blockChangedPayload(block: StoredBlock): {
  readonly documentId: string;
  readonly revisionId: string;
  readonly sourceBlockId: string;
  readonly status: StoredBlock["status"];
  readonly version: number;
  readonly failureKind: StoredBlock["failureKind"];
} {
  return {
    documentId: block.documentId,
    revisionId: block.revisionId,
    sourceBlockId: block.sourceBlockId,
    status: block.status,
    version: block.version,
    failureKind: block.failureKind,
  };
}
