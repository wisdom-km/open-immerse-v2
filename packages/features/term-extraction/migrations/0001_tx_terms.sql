CREATE TABLE IF NOT EXISTS tx_documents (
  document_id TEXT PRIMARY KEY CHECK (length(document_id) >= 1),
  status TEXT NOT NULL CHECK (
    status IN (
      'idle',
      'declined',
      'extracting',
      'ready',
      'failed',
      'no_text_layer'
    )
  ),
  job_id TEXT,
  pages_done INTEGER NOT NULL CHECK (pages_done >= 0),
  pages_total INTEGER NOT NULL CHECK (pages_total >= 0),
  spent_json TEXT NOT NULL,
  failure_kind TEXT CHECK (
    failure_kind IS NULL
    OR failure_kind IN ('network', 'model_error', 'budget_exhausted')
  ),
  extractor_version TEXT,
  consent TEXT NOT NULL CHECK (consent IN ('none', 'once', 'always_vendor')),
  updated_at TEXT NOT NULL CHECK (length(updated_at) >= 1)
);

CREATE TABLE IF NOT EXISTS tx_doc_terms (
  document_id TEXT NOT NULL CHECK (length(document_id) >= 1),
  term_id TEXT NOT NULL CHECK (length(term_id) >= 1),
  surface TEXT NOT NULL CHECK (length(surface) >= 1),
  variants_json TEXT NOT NULL,
  translation TEXT,
  keep_original INTEGER NOT NULL CHECK (keep_original IN (0, 1)),
  first_page INTEGER NOT NULL CHECK (first_page >= 1),
  first_block_id TEXT NOT NULL CHECK (length(first_block_id) >= 1),
  first_source_block_id TEXT NOT NULL CHECK (length(first_source_block_id) >= 1),
  occurrences INTEGER NOT NULL CHECK (occurrences >= 1),
  definition_json TEXT,
  domain_json TEXT,
  PRIMARY KEY (document_id, term_id)
);

CREATE INDEX IF NOT EXISTS tx_doc_terms_document
ON tx_doc_terms (document_id);

CREATE TABLE IF NOT EXISTS tx_completed_pages (
  document_id TEXT NOT NULL CHECK (length(document_id) >= 1),
  page INTEGER NOT NULL CHECK (page >= 1),
  PRIMARY KEY (document_id, page)
);

CREATE TABLE IF NOT EXISTS tx_glossary_library (
  source_key TEXT PRIMARY KEY CHECK (length(source_key) >= 1),
  source TEXT NOT NULL CHECK (length(source) >= 1),
  target TEXT NOT NULL CHECK (length(target) >= 1),
  note TEXT
);

CREATE TABLE IF NOT EXISTS tx_glossary_document (
  document_id TEXT NOT NULL CHECK (length(document_id) >= 1),
  source_key TEXT NOT NULL CHECK (length(source_key) >= 1),
  source TEXT NOT NULL CHECK (length(source) >= 1),
  target TEXT NOT NULL CHECK (length(target) >= 1),
  note TEXT,
  PRIMARY KEY (document_id, source_key)
);

CREATE TABLE IF NOT EXISTS tx_always_vendors (
  vendor_id TEXT PRIMARY KEY CHECK (length(vendor_id) >= 1)
);
