CREATE TABLE doc_adopted_pages (
  document_id TEXT NOT NULL CHECK (length(document_id) >= 1),
  page INTEGER NOT NULL CHECK (page >= 1),
  revision_id TEXT NOT NULL CHECK (length(revision_id) >= 1),
  content_digest TEXT NOT NULL CHECK (length(content_digest) >= 1),
  adopted_at TEXT NOT NULL CHECK (length(adopted_at) >= 1),
  PRIMARY KEY (document_id, page)
);

CREATE TABLE doc_adopted_blocks (
  document_id TEXT NOT NULL CHECK (length(document_id) >= 1),
  page INTEGER NOT NULL CHECK (page >= 1),
  block_id TEXT NOT NULL CHECK (length(block_id) >= 1),
  order_index INTEGER NOT NULL CHECK (order_index >= 0),
  kind TEXT NOT NULL CHECK (length(kind) >= 1),
  text TEXT,
  latex TEXT,
  bbox_json TEXT,
  aligned_bbox_json TEXT,
  alignment TEXT NOT NULL CHECK (alignment IN ('aligned', 'page_level', 'unaligned')),
  PRIMARY KEY (document_id, page, block_id),
  FOREIGN KEY (document_id, page) REFERENCES doc_adopted_pages (document_id, page)
);
