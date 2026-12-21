import type { AppStorage, SqlValue } from "@oi/platform-node";

import type { StoredTranslationBlock } from "../application/ports/provider-call.js";

import type {
  TranslationCacheEntry,
  TranslationStore,
} from "../application/ports/translation-store.js";
import { blockFromRow, cacheFromRow } from "./sqlite-translation-rows.js";

const BLOCK_COLUMNS = `document_id, revision_id, source_block_id, version, block_kind,
  status, failure_kind, markdown, crops_json, format_version, provider_id, model_id,
  target_lang, cache_key, formula_digest, check_result, check_codes_json, updated_at`;

const UPSERT_BLOCK = `INSERT INTO tr_blocks (${BLOCK_COLUMNS})
VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
ON CONFLICT(document_id, revision_id, source_block_id, version) DO UPDATE SET
  block_kind = excluded.block_kind,
  status = excluded.status,
  failure_kind = excluded.failure_kind,
  markdown = excluded.markdown,
  crops_json = excluded.crops_json,
  provider_id = excluded.provider_id,
  model_id = excluded.model_id,
  cache_key = excluded.cache_key,
  formula_digest = excluded.formula_digest,
  check_result = excluded.check_result,
  check_codes_json = excluded.check_codes_json,
  updated_at = excluded.updated_at`;

const UPSERT_CACHE = `INSERT INTO tr_cache (
  cache_key, markdown, crops_json, check_result, check_codes_json,
  provider_id, model_id, created_at
) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
ON CONFLICT(cache_key) DO UPDATE SET
  markdown = excluded.markdown,
  crops_json = excluded.crops_json,
  check_result = excluded.check_result,
  check_codes_json = excluded.check_codes_json,
  provider_id = excluded.provider_id,
  model_id = excluded.model_id,
  created_at = excluded.created_at`;

export function createSqliteTranslationStore(
  storage: AppStorage,
): TranslationStore {
  return {
    readBlock(documentId, revisionId, sourceBlockId, version) {
      const row = storage.query(
        `SELECT ${BLOCK_COLUMNS} FROM tr_blocks
         WHERE document_id = ? AND revision_id = ? AND source_block_id = ? AND version = ?`,
        [documentId, revisionId, sourceBlockId, version],
      );
      return row === undefined ? undefined : blockFromRow(row);
    },
    listBlockVersions(documentId, revisionId, sourceBlockId) {
      return storage
        .queryAll(
          `SELECT ${BLOCK_COLUMNS} FROM tr_blocks
           WHERE document_id = ? AND revision_id = ? AND source_block_id = ?
           ORDER BY version ASC`,
          [documentId, revisionId, sourceBlockId],
        )
        .flatMap((row) => {
          const parsed = blockFromRow(row);
          return parsed === undefined ? [] : [parsed];
        });
    },
    listRevisionBlocks(documentId, revisionId) {
      return storage
        .queryAll(
          `SELECT ${BLOCK_COLUMNS} FROM tr_blocks
           WHERE document_id = ? AND revision_id = ?
           ORDER BY source_block_id ASC, version ASC`,
          [documentId, revisionId],
        )
        .flatMap((row) => {
          const parsed = blockFromRow(row);
          return parsed === undefined ? [] : [parsed];
        });
    },
    writeBlock(block) {
      storage.execute(UPSERT_BLOCK, blockParams(block));
    },
    readCache(cacheKey) {
      const row = storage.query(
        `SELECT cache_key, markdown, crops_json, check_result, check_codes_json,
                provider_id, model_id, created_at
         FROM tr_cache WHERE cache_key = ?`,
        [cacheKey],
      );
      return row === undefined ? undefined : cacheFromRow(row);
    },
    writeCache(entry) {
      storage.execute(UPSERT_CACHE, cacheParams(entry));
    },
  };
}

function blockParams(block: StoredTranslationBlock): SqlValue[] {
  return [
    block.documentId,
    block.revisionId,
    block.sourceBlockId,
    block.version,
    block.blockKind,
    block.status,
    block.failureKind,
    block.markdown,
    JSON.stringify(block.crops),
    block.formatVersion,
    block.model.providerId,
    block.model.modelId,
    block.targetLang,
    block.cacheKey,
    block.formulaDigest,
    block.check.result,
    JSON.stringify(block.check.codes),
    block.updatedAt,
  ];
}

function cacheParams(entry: TranslationCacheEntry): SqlValue[] {
  return [
    entry.cacheKey,
    entry.markdown,
    JSON.stringify(entry.crops),
    entry.check.result,
    JSON.stringify(entry.check.codes),
    entry.model.providerId,
    entry.model.modelId,
    entry.createdAt,
  ];
}
