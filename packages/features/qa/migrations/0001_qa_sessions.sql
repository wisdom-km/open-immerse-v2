CREATE TABLE IF NOT EXISTS qa_sessions (
  id TEXT PRIMARY KEY CHECK (length(id) >= 1),
  document_id TEXT NOT NULL CHECK (length(document_id) >= 1),
  created_at TEXT NOT NULL CHECK (length(created_at) >= 1),
  updated_at TEXT NOT NULL CHECK (length(updated_at) >= 1)
);

CREATE INDEX IF NOT EXISTS qa_sessions_document
ON qa_sessions (document_id, updated_at);

CREATE TABLE IF NOT EXISTS qa_messages (
  id TEXT PRIMARY KEY CHECK (length(id) >= 1),
  session_id TEXT NOT NULL CHECK (length(session_id) >= 1),
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  markdown TEXT NOT NULL,
  citations_json TEXT NOT NULL,
  status TEXT NOT NULL CHECK (
    status IN ('streaming', 'completed', 'cancelled', 'failed')
  ),
  error_code TEXT,
  created_at TEXT NOT NULL CHECK (length(created_at) >= 1),
  FOREIGN KEY (session_id) REFERENCES qa_sessions (id)
);

CREATE INDEX IF NOT EXISTS qa_messages_session
ON qa_messages (session_id, created_at);

CREATE TABLE IF NOT EXISTS qa_jobs (
  job_id TEXT PRIMARY KEY CHECK (length(job_id) >= 1),
  session_id TEXT NOT NULL CHECK (length(session_id) >= 1),
  message_id TEXT NOT NULL CHECK (length(message_id) >= 1),
  status TEXT NOT NULL CHECK (
    status IN ('streaming', 'completed', 'cancelled', 'failed')
  )
);
