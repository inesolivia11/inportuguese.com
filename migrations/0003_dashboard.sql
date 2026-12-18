-- Dashboard: everything Inês edits herself
ALTER TABLE products ADD COLUMN short TEXT;
ALTER TABLE products ADD COLUMN kind TEXT NOT NULL DEFAULT 'PDF pack';
ALTER TABLE products ADD COLUMN pages INTEGER;
ALTER TABLE products ADD COLUMN has_audio INTEGER NOT NULL DEFAULT 0;
ALTER TABLE products ADD COLUMN blurb TEXT;
ALTER TABLE products ADD COLUMN inside TEXT;            -- one item per line
ALTER TABLE products ADD COLUMN cover TEXT NOT NULL DEFAULT 'green';  -- green | leaf | sage | yellow
ALTER TABLE products ADD COLUMN cover_image TEXT;       -- media key, optional photo cover
ALTER TABLE products ADD COLUMN position INTEGER NOT NULL DEFAULT 0;
ALTER TABLE products ADD COLUMN updated_at INTEGER;
ALTER TABLE users ADD COLUMN country TEXT;
ALTER TABLE users ADD COLUMN welcome_sent_at INTEGER;
ALTER TABLE users ADD COLUMN last_login_at INTEGER;
-- editable texts and photos (key -> value); missing keys fall back to the defaults in the code
CREATE TABLE IF NOT EXISTS content (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at INTEGER NOT NULL DEFAULT (unixepoch())
);
-- the sample packs get the details shown on the site
UPDATE products SET short='Starter Pack', kind='PDF pack', pages=48, has_audio=1, cover='green', position=1, title='European Portuguese Starter Pack (A1)',
  blurb='Your first steps in the Portuguese of Portugal, with lessons, worksheets and flashcards.',
  inside='Greetings, numbers, days and the verbs you need first
Worksheets with an answer key
Flashcards for the first 200 words
Audio for every dialogue' WHERE slug='starter-pack-a1';
UPDATE products SET short='Ser e Estar', kind='Topic pack', pages=22, has_audio=1, cover='leaf', position=2, title='Ser or Estar? (A2)',
  blurb='40 examples with audio, exercises and an answer key.',
  inside='When to use ser, when to use estar
40 real examples with audio
Exercises + answer key' WHERE slug='ser-e-estar-a2';
UPDATE products SET short='Café Talk', kind='PDF pack', pages=36, has_audio=0, cover='sage', position=3, title='Café Conversations (B1)',
  blurb='Real dialogues you hear at the café, with the expressions people actually use.',
  inside='12 dialogues from everyday Lisbon
The expressions behind each one
Speaking prompts to practise out loud' WHERE slug='cafe-conversations-b1';
