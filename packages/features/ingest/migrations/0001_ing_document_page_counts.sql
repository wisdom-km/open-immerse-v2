CREATE TABLE IF NOT EXISTS ing_document_page_counts (
  document_id TEXT PRIMARY KEY CHECK (length(document_id) >= 1),
  page_count INTEGER NOT NULL CHECK (page_count >= 1)
);
