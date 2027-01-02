CREATE TABLE nt_notes (
  id TEXT PRIMARY KEY CHECK (length(id) >= 1),
  document_id TEXT NOT NULL CHECK (
    length(document_id) = 64 AND document_id NOT GLOB '*[^0-9a-f]*'
  ),
  revision_id TEXT NOT NULL CHECK (length(revision_id) >= 1),
  page INTEGER NOT NULL CHECK (page >= 1),
  block_id TEXT,
  quote_exact TEXT NOT NULL CHECK (length(quote_exact) >= 1),
  quote_prefix TEXT,
  quote_suffix TEXT,
  bbox_json TEXT,
  source_text_hash TEXT,
  quote TEXT NOT NULL,
  body TEXT NOT NULL,
  tags_json TEXT NOT NULL,
  anchor_status TEXT NOT NULL CHECK (
    anchor_status IN ('anchored', 'needs_reanchor')
  ),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX nt_notes_by_document ON nt_notes (document_id, created_at, id);
