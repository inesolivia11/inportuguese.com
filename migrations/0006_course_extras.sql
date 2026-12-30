-- Course page extras from Inês's design: English subtitle per module, course-wide materials, private notes per lesson.
ALTER TABLE modules ADD COLUMN subtitle TEXT;
CREATE TABLE IF NOT EXISTS course_files (
  course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  file_id INTEGER NOT NULL REFERENCES files(id) ON DELETE CASCADE,
  label TEXT,
  position INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (course_id, file_id)
);
CREATE TABLE IF NOT EXISTS lesson_notes (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  lesson_id INTEGER NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
  PRIMARY KEY (user_id, lesson_id)
);
