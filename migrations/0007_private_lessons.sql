-- 1-1 lessons (Inês's private students): one page per lesson with a summary, materials,
-- homework (TPC) to download and hand in, and a question thread with Inês.
CREATE TABLE IF NOT EXISTS private_lessons (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  lesson_date INTEGER NOT NULL,
  title TEXT NOT NULL,
  summary TEXT,
  homework_due INTEGER,
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at INTEGER
);
CREATE INDEX IF NOT EXISTS private_lessons_user ON private_lessons(user_id, lesson_date);
CREATE TABLE IF NOT EXISTS private_lesson_files (
  lesson_id INTEGER NOT NULL REFERENCES private_lessons(id) ON DELETE CASCADE,
  file_id INTEGER NOT NULL REFERENCES files(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'material',   -- material | homework
  position INTEGER NOT NULL DEFAULT 0,
  opened_at INTEGER,
  PRIMARY KEY (lesson_id, file_id)
);
CREATE TABLE IF NOT EXISTS homework_submissions (
  id INTEGER PRIMARY KEY,
  lesson_id INTEGER NOT NULL REFERENCES private_lessons(id) ON DELETE CASCADE,
  file_id INTEGER NOT NULL REFERENCES files(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  seen_at INTEGER
);
CREATE TABLE IF NOT EXISTS private_lesson_messages (
  id INTEGER PRIMARY KEY,
  lesson_id INTEGER NOT NULL REFERENCES private_lessons(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  seen_at INTEGER
);
CREATE INDEX IF NOT EXISTS plm_lesson ON private_lesson_messages(lesson_id, created_at);
