CREATE TABLE lib_bibliographic (
  document_id TEXT PRIMARY KEY CHECK (length(document_id) = 64 AND document_id NOT GLOB '*[^0-9a-f]*'),
  authors TEXT NOT NULL DEFAULT '[]',
  year INTEGER,
  doi TEXT,
  arxiv_id TEXT,
  arxiv_version TEXT
);
