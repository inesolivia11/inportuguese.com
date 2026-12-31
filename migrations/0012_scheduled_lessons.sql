-- Upcoming 1-1 lessons Inês sets for each student: when, how long and the Google Meet link.
-- The student sees the next one on Home and Lessons with a "Join on Google Meet" button.
CREATE TABLE IF NOT EXISTS scheduled_lessons (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  starts_at INTEGER NOT NULL,
  duration_min INTEGER NOT NULL DEFAULT 60,
  meet_url TEXT,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS scheduled_lessons_user ON scheduled_lessons(user_id, starts_at);
