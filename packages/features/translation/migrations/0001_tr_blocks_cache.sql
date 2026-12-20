CREATE TABLE IF NOT EXISTS tr_blocks (
  document_id TEXT NOT NULL CHECK (length(document_id) >= 1),
  revision_id TEXT NOT NULL CHECK (length(revision_id) >= 1),
  source_block_id TEXT NOT NULL CHECK (length(source_block_id) >= 1),
  version INTEGER NOT NULL CHECK (version >= 1),
  block_kind TEXT NOT NULL CHECK (
    block_kind IN (
      'paragraph',
      'heading',
      'caption',
      'footnote',
      'list_item',
      'quote'
    )
  ),
  status TEXT NOT NULL CHECK (status IN ('success', 'failed', 'retranslating')),
  failure_kind TEXT CHECK (
    failure_kind IS NULL
    OR failure_kind IN ('check_failed', 'network', 'model_error')
  ),
  markdown TEXT,
  crops_json TEXT NOT NULL,
  format_version TEXT NOT NULL CHECK (format_version = 'oi-md/1'),
  provider_id TEXT NOT NULL CHECK (length(provider_id) >= 1),
  model_id TEXT NOT NULL CHECK (length(model_id) >= 1),
  target_lang TEXT NOT NULL CHECK (target_lang = 'zh-CN'),
  cache_key TEXT NOT NULL CHECK (length(cache_key) >= 1),
  formula_digest TEXT NOT NULL CHECK (length(formula_digest) >= 1),
  check_result TEXT NOT NULL CHECK (
    check_result IN ('passed', 'failed', 'not_run')
  ),
  check_codes_json TEXT NOT NULL,
  updated_at TEXT NOT NULL CHECK (length(updated_at) >= 1),
  PRIMARY KEY (document_id, revision_id, source_block_id, version)
);

CREATE INDEX IF NOT EXISTS tr_blocks_document_revision
ON tr_blocks (document_id, revision_id);

CREATE INDEX IF NOT EXISTS tr_blocks_cache_key
ON tr_blocks (cache_key);

CREATE TABLE IF NOT EXISTS tr_cache (
  cache_key TEXT PRIMARY KEY CHECK (length(cache_key) >= 1),
  markdown TEXT NOT NULL,
  crops_json TEXT NOT NULL,
  check_result TEXT NOT NULL CHECK (check_result = 'passed'),
  check_codes_json TEXT NOT NULL,
  provider_id TEXT NOT NULL CHECK (length(provider_id) >= 1),
  model_id TEXT NOT NULL CHECK (length(model_id) >= 1),
  created_at TEXT NOT NULL CHECK (length(created_at) >= 1)
);

CREATE INDEX IF NOT EXISTS tr_cache_created_at
ON tr_cache (created_at);
