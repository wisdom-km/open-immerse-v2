import type { StoredTranslationBlock } from "@oi/contracts";

export type TranslationCacheEntry = Readonly<{
  cacheKey: string;
  markdown: string;
  crops: StoredTranslationBlock["crops"];
  check: StoredTranslationBlock["check"];
  model: StoredTranslationBlock["model"];
  createdAt: string;
}>;

export type TranslationStore = {
  readBlock(
    documentId: string,
    revisionId: string,
    sourceBlockId: string,
    version: number,
  ): StoredTranslationBlock | undefined;
  listBlockVersions(
    documentId: string,
    revisionId: string,
    sourceBlockId: string,
  ): readonly StoredTranslationBlock[];
  listRevisionBlocks(
    documentId: string,
    revisionId: string,
  ): readonly StoredTranslationBlock[];
  writeBlock(block: StoredTranslationBlock): void;
  readCache(cacheKey: string): TranslationCacheEntry | undefined;
  writeCache(entry: TranslationCacheEntry): void;
};
