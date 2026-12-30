-- PDF editor: each student's own notes on a PDF (typing, highlighter, pencil), and questions sent to Inês from a page.
CREATE TABLE IF NOT EXISTS pdf_notes (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  file_id INTEGER NOT NULL REFERENCES files(id) ON DELETE CASCADE,
  data TEXT NOT NULL,
  updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
  PRIMARY KEY (user_id, file_id)
);
CREATE TABLE IF NOT EXISTS pdf_questions (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  file_id INTEGER NOT NULL REFERENCES files(id) ON DELETE CASCADE,
  page INTEGER NOT NULL,
  body TEXT NOT NULL,
  snapshot_key TEXT,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
