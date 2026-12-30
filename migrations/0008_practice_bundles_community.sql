-- Part 2: flashcards and practice, phrases saved from lessons, pack bundles, profile pictures, community space.

-- Flashcard decks. A deck is free (no product), comes with a pack (product_slug), or is a student's own
-- "My phrases" deck (owner_user_id).
CREATE TABLE IF NOT EXISTS decks (
  id INTEGER PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  subtitle TEXT,
  level TEXT,
  product_slug TEXT REFERENCES products(slug) ON DELETE SET NULL,
  owner_user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  published INTEGER NOT NULL DEFAULT 0,
  position INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE TABLE IF NOT EXISTS cards (
  id INTEGER PRIMARY KEY,
  deck_id INTEGER NOT NULL REFERENCES decks(id) ON DELETE CASCADE,
  pt TEXT NOT NULL,
  en TEXT NOT NULL,
  example TEXT,
  audio_file_id INTEGER REFERENCES files(id) ON DELETE SET NULL,
  position INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS cards_deck ON cards(deck_id, position);
-- Spaced repetition state per student and card (SM-2 style, like Anki)
CREATE TABLE IF NOT EXISTS card_reviews (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  card_id INTEGER NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
  due_at INTEGER NOT NULL,
  interval_days REAL NOT NULL DEFAULT 0,
  ease REAL NOT NULL DEFAULT 2.5,
  reps INTEGER NOT NULL DEFAULT 0,
  lapses INTEGER NOT NULL DEFAULT 0,
  last_at INTEGER,
  PRIMARY KEY (user_id, card_id)
);
CREATE INDEX IF NOT EXISTS card_reviews_due ON card_reviews(user_id, due_at);
-- Every answer, for streaks, points and the activity chart
CREATE TABLE IF NOT EXISTS review_log (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  card_id INTEGER NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
  rating INTEGER NOT NULL,          -- 1 again, 2 hard, 3 good, 4 easy
  at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS review_log_user ON review_log(user_id, at);

-- Phrases under a course lesson ("Phrases" tab, "Save to Practice")
CREATE TABLE IF NOT EXISTS lesson_phrases (
  id INTEGER PRIMARY KEY,
  lesson_id INTEGER NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  pt TEXT NOT NULL,
  en TEXT NOT NULL,
  position INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS lesson_phrases_lesson ON lesson_phrases(lesson_id, position);

-- Pack bundles: buying the bundle gives every pack inside it
CREATE TABLE IF NOT EXISTS bundle_items (
  bundle_slug TEXT NOT NULL REFERENCES products(slug) ON DELETE CASCADE,
  item_slug TEXT NOT NULL REFERENCES products(slug) ON DELETE CASCADE,
  position INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (bundle_slug, item_slug)
);
-- What each student owns: their purchases plus everything inside the bundles they bought
CREATE VIEW IF NOT EXISTS owned AS
  SELECT user_id, product_slug FROM purchases
  UNION SELECT p.user_id, b.item_slug FROM purchases p JOIN bundle_items b ON b.bundle_slug = p.product_slug;

-- Profile pictures
ALTER TABLE users ADD COLUMN avatar_key TEXT;

-- Community: posts and replies, visible to every signed-in student. Inês can pin and hide.
CREATE TABLE IF NOT EXISTS posts (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  topic TEXT NOT NULL DEFAULT 'general',
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  pinned INTEGER NOT NULL DEFAULT 0,
  hidden INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  last_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS posts_recent ON posts(hidden, pinned, last_at);
CREATE TABLE IF NOT EXISTS post_replies (
  id INTEGER PRIMARY KEY,
  post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  hidden INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS post_replies_post ON post_replies(post_id, created_at);
CREATE TABLE IF NOT EXISTS post_likes (
  post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (post_id, user_id)
);
