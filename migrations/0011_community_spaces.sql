-- Two separate communities: students of the video courses, and 1-1 lesson students.
ALTER TABLE posts ADD COLUMN space TEXT NOT NULL DEFAULT 'course';
CREATE INDEX IF NOT EXISTS posts_space ON posts (space, last_at);
