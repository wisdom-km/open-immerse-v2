CREATE TABLE bud_limits (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  mode TEXT NOT NULL CHECK (mode IN ('limited', 'unlimited')),
  total_amount REAL CHECK (total_amount IS NULL OR total_amount >= 0),
  document_amount REAL CHECK (document_amount IS NULL OR document_amount >= 0),
  day_amount REAL CHECK (day_amount IS NULL OR day_amount >= 0),
  month_amount REAL CHECK (month_amount IS NULL OR month_amount >= 0),
  accounts_json TEXT NOT NULL
);

CREATE TABLE bud_prices (
  vendor_id TEXT NOT NULL CHECK (length(vendor_id) >= 1),
  capability TEXT NOT NULL CHECK (length(capability) >= 1),
  per_request REAL CHECK (per_request IS NULL OR per_request >= 0),
  per_page REAL CHECK (per_page IS NULL OR per_page >= 0),
  per_token REAL CHECK (per_token IS NULL OR per_token >= 0),
  PRIMARY KEY (vendor_id, capability)
);

CREATE TABLE bud_entries (
  id TEXT PRIMARY KEY CHECK (length(id) >= 1),
  vendor_id TEXT NOT NULL CHECK (length(vendor_id) >= 1),
  capability TEXT NOT NULL CHECK (length(capability) >= 1),
  job_id TEXT NOT NULL CHECK (length(job_id) >= 1),
  document_id TEXT,
  status TEXT NOT NULL CHECK (status IN ('reserved', 'settled', 'released')),
  reserved_requests REAL NOT NULL CHECK (reserved_requests >= 0),
  reserved_pages REAL NOT NULL CHECK (reserved_pages >= 0),
  reserved_tokens REAL NOT NULL CHECK (reserved_tokens >= 0),
  reserved_amount REAL CHECK (reserved_amount IS NULL OR reserved_amount >= 0),
  settled_requests REAL CHECK (settled_requests IS NULL OR settled_requests >= 0),
  settled_pages REAL CHECK (settled_pages IS NULL OR settled_pages >= 0),
  settled_tokens REAL CHECK (settled_tokens IS NULL OR settled_tokens >= 0),
  settled_amount REAL CHECK (settled_amount IS NULL OR settled_amount >= 0),
  created_at_ms INTEGER NOT NULL CHECK (created_at_ms >= 0),
  closed_at_ms INTEGER CHECK (closed_at_ms IS NULL OR closed_at_ms >= 0)
);

CREATE UNIQUE INDEX bud_entries_open_job
ON bud_entries (vendor_id, capability, job_id)
WHERE status = 'reserved';
