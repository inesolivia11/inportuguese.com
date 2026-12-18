-- Student reviews: imported from Simplyreview, sent by students from their Student area, or added by Inês
CREATE TABLE IF NOT EXISTS reviews (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  country TEXT,            -- ISO code, e.g. DE
  level TEXT,
  title TEXT,
  text TEXT,
  rating INTEGER NOT NULL DEFAULT 5,
  video TEXT,              -- media key of a video review
  poster TEXT,             -- media key of the video's still
  duration TEXT,           -- e.g. 1:24
  status TEXT NOT NULL DEFAULT 'pending',   -- pending | published | rejected
  featured INTEGER NOT NULL DEFAULT 0,
  source TEXT NOT NULL DEFAULT 'site',      -- site | simplyreview | admin
  review_date INTEGER NOT NULL DEFAULT (unixepoch()),
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS reviews_status ON reviews(status, review_date);
