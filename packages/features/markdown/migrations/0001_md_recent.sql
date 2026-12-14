CREATE TABLE md_recent (
  recent_id TEXT PRIMARY KEY CHECK (
    length(recent_id) >= 1
    AND recent_id NOT GLOB '*[/\\]*'
    AND instr(recent_id, ':') = 0
  ),
  path TEXT NOT NULL CHECK (length(path) >= 1),
  file_name TEXT NOT NULL CHECK (length(file_name) >= 1),
  folder_name TEXT NOT NULL CHECK (length(folder_name) >= 1),
  remembered_at TEXT NOT NULL
);

CREATE UNIQUE INDEX md_recent_path ON md_recent (path);
