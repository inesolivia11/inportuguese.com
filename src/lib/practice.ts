// Flashcards and practice: decks, cards, spaced repetition (like Anki), "My phrases", streaks and points.
import { E, type User } from './server';
import { unzipSync, strFromU8 } from 'fflate';

export type Deck = { id: number; slug: string; title: string; subtitle: string | null; level: string | null; product_slug: string | null; owner_user_id: number | null; published: number; position: number };
export type Card = { id: number; deck_id: number; pt: string; en: string; example: string | null; example_en: string | null; note: string | null; audio_file_id: number | null; position: number };
export type Due = Card & { due_at: number | null; interval_days: number | null; ease: number | null; reps: number | null };

const DAY = 86400;
export const NEW_PER_DAY = 20;
const nowS = () => Math.floor(Date.now() / 1000);

/** Decks this student can practise: free published decks, decks of packs they own, and their own "My phrases". */
export async function decksFor(user: User) {
  const where = user.is_admin
    ? '(d.owner_user_id IS NULL OR d.owner_user_id = ?1)'
    : '(d.owner_user_id = ?1 OR (d.owner_user_id IS NULL AND d.published = 1 AND (d.product_slug IS NULL OR d.product_slug IN (SELECT product_slug FROM owned WHERE user_id = ?1))))';
  return (await E.DB.prepare(
    `SELECT d.id, d.slug, d.title, d.subtitle, d.level, d.product_slug, d.owner_user_id, d.published, d.position,
       (SELECT COUNT(*) FROM cards c WHERE c.deck_id = d.id) AS total,
       (SELECT COUNT(*) FROM cards c JOIN card_reviews r ON r.card_id = c.id AND r.user_id = ?1 WHERE c.deck_id = d.id) AS seen,
       (SELECT COUNT(*) FROM cards c JOIN card_reviews r ON r.card_id = c.id AND r.user_id = ?1 WHERE c.deck_id = d.id AND r.due_at <= ?2) AS due,
       (SELECT COUNT(*) FROM cards c JOIN card_reviews r ON r.card_id = c.id AND r.user_id = ?1 WHERE c.deck_id = d.id AND r.interval_days >= 21) AS mastered
     FROM decks d WHERE ${where} ORDER BY d.owner_user_id IS NOT NULL, d.position, d.id`
  ).bind(user.id, nowS()).all<Deck & { total: number; seen: number; due: number; mastered: number }>()).results;
}
/** Decks of packs the student hasn't bought yet, to show as "Comes with ..." */
export async function lockedDecks(user: User) {
  if (user.is_admin) return [];
  return (await E.DB.prepare(
    `SELECT d.slug, d.title, d.level, d.product_slug, p.title AS pack_title, (SELECT COUNT(*) FROM cards c WHERE c.deck_id = d.id) AS total
     FROM decks d JOIN products p ON p.slug = d.product_slug AND p.active = 1
     WHERE d.owner_user_id IS NULL AND d.published = 1 AND d.product_slug NOT IN (SELECT product_slug FROM owned WHERE user_id = ?) ORDER BY d.position, d.id`
  ).bind(user.id).all<{ slug: string; title: string; level: string | null; product_slug: string; pack_title: string; total: number }>()).results;
}
export async function getDeck(slug: string) {
  return E.DB.prepare('SELECT id, slug, title, subtitle, level, product_slug, owner_user_id, published, position FROM decks WHERE slug = ?').bind(slug).first<Deck>();
}
export async function canPractise(user: User, d: Deck) {
  if (d.owner_user_id) return d.owner_user_id === user.id;
  if (user.is_admin) return true;
  if (!d.published) return false;
  if (!d.product_slug) return true;
  return !!(await E.DB.prepare('SELECT 1 FROM owned WHERE user_id = ? AND product_slug = ? LIMIT 1').bind(user.id, d.product_slug).first());
}
export async function cardsOf(deckId: number) {
  return (await E.DB.prepare('SELECT id, deck_id, pt, en, example, example_en, note, audio_file_id, position FROM cards WHERE deck_id = ? ORDER BY position, id').bind(deckId).all<Card>()).results;
}
/** Today's session: due cards first (oldest first), then new cards up to today's limit. */
export async function session(user: User, deckId: number, all = false) {
  const t = nowS();
  const due = (await E.DB.prepare(
    `SELECT c.id, c.deck_id, c.pt, c.en, c.example, c.example_en, c.note, c.audio_file_id, c.position, r.due_at, r.interval_days, r.ease, r.reps
     FROM cards c JOIN card_reviews r ON r.card_id = c.id AND r.user_id = ? WHERE c.deck_id = ? ${all ? '' : 'AND r.due_at <= ?'} ORDER BY r.due_at LIMIT 200`
  ).bind(...(all ? [user.id, deckId] : [user.id, deckId, t])).all<Due>()).results;
  const startOfDay = t - (t % DAY);
  const newToday = (await E.DB.prepare(
    `SELECT COUNT(DISTINCT l.card_id) AS n FROM review_log l JOIN cards c ON c.id = l.card_id
     WHERE l.user_id = ? AND c.deck_id = ? AND l.at >= ? AND l.card_id NOT IN (SELECT card_id FROM review_log WHERE user_id = ? AND at < ?)`
  ).bind(user.id, deckId, startOfDay, user.id, startOfDay).first<{ n: number }>())?.n ?? 0;
  const fresh = (await E.DB.prepare(
    `SELECT c.id, c.deck_id, c.pt, c.en, c.example, c.example_en, c.note, c.audio_file_id, c.position, NULL AS due_at, NULL AS interval_days, NULL AS ease, NULL AS reps
     FROM cards c WHERE c.deck_id = ? AND c.id NOT IN (SELECT card_id FROM card_reviews WHERE user_id = ?) ORDER BY c.position, c.id LIMIT ?`
  ).bind(deckId, user.id, all ? 500 : Math.max(0, NEW_PER_DAY - newToday)).all<Due>()).results;
  return [...due, ...fresh];
}

/** SM-2 scheduling. rating: 1 again · 2 hard · 3 good · 4 easy. Returns the new state. */
export function schedule(prev: { interval_days: number; ease: number; reps: number; lapses: number } | null, rating: 1 | 2 | 3 | 4) {
  let { interval_days: iv, ease, reps, lapses } = prev ?? { interval_days: 0, ease: 2.5, reps: 0, lapses: 0 };
  if (rating === 1) { lapses += prev ? 1 : 0; reps = 0; iv = 0; ease = Math.max(1.3, ease - 0.2); }
  else {
    if (reps === 0) iv = rating === 2 ? 0.5 : rating === 3 ? 1 : 4;
    else if (reps === 1) iv = rating === 2 ? 2 : rating === 3 ? 3 : 6;
    else iv = Math.max(iv + 1, iv * (rating === 2 ? 1.2 : rating === 3 ? ease : ease * 1.3));
    if (rating === 2) ease = Math.max(1.3, ease - 0.15);
    if (rating === 4) ease += 0.15;
    reps += 1;
  }
  iv = Math.min(iv, 365);
  const wait = rating === 1 ? 60 : Math.round(iv * DAY);
  return { interval_days: Math.round(iv * 100) / 100, ease: Math.round(ease * 100) / 100, reps, lapses, wait };
}
/** "10 min", "1 day", "3 days", "2 mo" for the buttons */
/** Cards that come back between now and the end of tomorrow (UTC days, like the streak). */
export async function dueSoon(userId: number) {
  const t = nowS(), until = (Math.floor(t / DAY) + 2) * DAY;
  const n = (await E.DB.prepare('SELECT COUNT(*) AS n FROM card_reviews WHERE user_id = ? AND due_at > ? AND due_at <= ?').bind(userId, t, until).first<{ n: number }>())?.n ?? 0;
  return { n, until };
}
/** A card as the review screen needs it. */
export const toSessionCard = (c: Due, deck: string) => ({
  id: c.id, pt: c.pt, en: c.en, ex: c.example ?? '', exEn: c.example_en ?? '', note: c.note ?? '', deck,
  audio: c.audio_file_id ? `/api/files/${c.audio_file_id}?view` : '',
  st: c.reps == null ? null : { interval_days: c.interval_days ?? 0, ease: c.ease ?? 2.5, reps: c.reps, lapses: 0 },
  dueAt: c.due_at,
});
export function waitLabel(sec: number) {
  if (sec < 3600) return `${Math.max(1, Math.round(sec / 60))} min`;
  if (sec < DAY) return `${Math.round(sec / 3600)} h`;
  const d = Math.round(sec / DAY);
  if (d < 31) return d === 1 ? '1 day' : `${d} days`;
  const m = Math.round(d / 30);
  return m < 12 ? `${m} mo` : '1 year';
}

/** The student's own deck for phrases saved from lessons. */
export async function myPhrasesDeck(user: User) {
  const slug = `my-phrases-${user.id}`;
  const d = await getDeck(slug);
  if (d) return d;
  await E.DB.prepare("INSERT OR IGNORE INTO decks (slug, title, subtitle, owner_user_id, published, position) VALUES (?, 'My phrases', 'Saved from your lessons', ?, 1, 9999)").bind(slug, user.id).run();
  return (await getDeck(slug))!;
}

/** Days in a row with any learning (a lesson finished or cards practised), counting today or yesterday. */
export async function activity(userId: number) {
  const rows = (await E.DB.prepare(
    `SELECT DISTINCT day FROM (
       SELECT CAST(at / 86400 AS INTEGER) AS day FROM review_log WHERE user_id = ?1
       UNION SELECT CAST(completed_at / 86400 AS INTEGER) FROM lesson_progress WHERE user_id = ?1 AND completed_at IS NOT NULL
     ) ORDER BY day DESC LIMIT 400`
  ).bind(userId).all<{ day: number }>()).results.map((r) => r.day);
  const today = Math.floor(nowS() / DAY);
  const set = new Set(rows);
  let streak = 0, d = set.has(today) ? today : today - 1;
  while (set.has(d)) { streak++; d--; }
  let best = 0, run = 0, prev = -2;
  for (const x of [...rows].reverse()) { run = x === prev + 1 ? run + 1 : 1; best = Math.max(best, run); prev = x; }
  const last28 = Array.from({ length: 28 }, (_, i) => set.has(today - 27 + i));
  return { streak, best, days: rows.length, last28, today: set.has(today) };
}

/** Points: 10 per finished lesson, 1 per card answer (max 50 a day), 5 per community post, 2 per reply. */
export async function pointsOf(userId: number) {
  const r = await E.DB.prepare(
    `SELECT
       (SELECT COUNT(*) FROM lesson_progress WHERE user_id = ?1 AND completed_at IS NOT NULL) AS lessons,
       (SELECT COALESCE(SUM(MIN(n, 50)), 0) FROM (SELECT COUNT(*) AS n FROM review_log WHERE user_id = ?1 GROUP BY CAST(at / 86400 AS INTEGER))) AS cardpts,
       (SELECT COUNT(*) FROM review_log WHERE user_id = ?1) AS answers,
       (SELECT COUNT(*) FROM card_reviews WHERE user_id = ?1) AS learned,
       (SELECT COUNT(*) FROM card_reviews WHERE user_id = ?1 AND interval_days >= 21) AS mastered,
       (SELECT COUNT(*) FROM posts WHERE user_id = ?1 AND hidden = 0) AS posts,
       (SELECT COUNT(*) FROM post_replies WHERE user_id = ?1 AND hidden = 0) AS replies,
       (SELECT COUNT(*) FROM cards c JOIN decks d ON d.id = c.deck_id WHERE d.owner_user_id = ?1) AS saved`
  ).bind(userId).first<{ lessons: number; cardpts: number; answers: number; learned: number; mastered: number; posts: number; replies: number; saved: number }>();
  const s = r ?? { lessons: 0, cardpts: 0, answers: 0, learned: 0, mastered: 0, posts: 0, replies: 0, saved: 0 };
  return { ...s, points: s.lessons * 10 + s.cardpts + s.posts * 5 + s.replies * 2 };
}
export const RANKS = [[0, 'Turista'], [50, 'Visitante'], [150, 'Vizinho'], [400, 'Residente'], [800, 'Alfacinha']] as const;
export const rankOf = (points: number) => {
  const cur = [...RANKS].reverse().find(([p]) => points >= p)!;
  const next = RANKS.find(([p]) => p > points);
  return { name: cur[1], next: next ? { name: next[1], at: next[0], left: next[0] - points } : null, from: cur[0] };
};

// ---- Imports for Inês: pasted rows, CSV or an Excel sheet --------------------------------------------------
export type Row = { pt: string; en: string; example: string; example_en: string; note: string };
/** Rows from pasted text or CSV. Columns: Portuguese, English, then optional Example, Example translation, Note
 *  ("How locals use it"). With a header row the columns can come in any order. Tab, ; or , separated. */
export function parseRows(text: string): Row[] {
  const lines = text.replace(/\r/g, '').split('\n').filter((l) => l.trim());
  const split = (l: string) => {
    const sep = l.includes('\t') ? '\t' : l.includes(';') ? ';' : l.includes(' = ') ? ' = ' : l.includes(' - ') ? ' - ' : ',';
    if (sep !== ',') return l.split(sep);
    const out: string[] = []; let cur = '', q = false;
    for (const ch of l) { if (ch === '"') q = !q; else if (ch === ',' && !q) { out.push(cur); cur = ''; } else cur += ch; }
    out.push(cur); return out;
  };
  return toRows(lines.map(split));
}
function toRows(table: string[][]): Row[] {
  const clean = (v: string | undefined) => (v ?? '').trim().replace(/^"|"$/g, '').slice(0, 500);
  let rows = table.map((r) => r.map(clean)).filter((r) => r.some(Boolean));
  // Default order: Portuguese, English, Example, Example translation, Note
  let col = { pt: 0, en: 1, example: 2, example_en: 3, note: 4 };
  const isHead = (r: string[]) => /^(pt|portugu|frente|front|palavra|word|frase|phrase|#|n\.?º?|no\.?)$|^(portugu|frente|front|palavra|frase|phrase)/i.test(r[0] ?? '') && r.slice(1).some((h) => /^(en|ingl|english|back|verso|tradu|meaning|portugu)/i.test(h));
  if (rows.length && isHead(rows[0])) {
    const h = rows[0].map((x) => x.toLowerCase());
    const find = (re: RegExp, not?: RegExp) => h.findIndex((x) => re.test(x) && !(not && not.test(x)));
    const pt = find(/portugu|frente|front|palavra|frase|phrase|^pt$|^word$/, /exemplo|example|tradu|translation/);
    const en = find(/^en$|ingl|english|back|verso|meaning|significado|^tradu|^translation$/, /exempl|example/);
    const ex = find(/exempl|example|sentence|frase de/, /tradu|translation|english|ingl/);
    const exEn = find(/(exempl|example).*(tradu|translation|english|ingl)|(tradu|translation).*(exempl|example)/);
    const note = find(/note|nota|tip|dica|local|how|uso|usage|context/);
    if (pt >= 0 && en >= 0) col = { pt, en, example: ex, example_en: exEn, note };
    rows = rows.slice(1);
  }
  // a first column of numbers (1, 2, 3...) is a card number, not Portuguese
  if (col.pt === 0 && rows.length && rows.every((r) => /^\d+$/.test(r[0]))) rows = rows.map((r) => r.slice(1));
  const at = (r: string[], i: number) => (i >= 0 ? r[i] ?? '' : '');
  return rows.filter((r) => at(r, col.pt) && at(r, col.en)).map((r) => ({ pt: at(r, col.pt), en: at(r, col.en), example: at(r, col.example), example_en: at(r, col.example_en), note: at(r, col.note) }));
}
/** First sheet of an .xlsx file → rows. */
export function parseXlsx(buf: Uint8Array): Row[] {
  const z = unzipSync(buf);
  const shared: string[] = [];
  const ss = z['xl/sharedStrings.xml'] ? strFromU8(z['xl/sharedStrings.xml']) : '';
  for (const si of ss.match(/<si>[\s\S]*?<\/si>/g) ?? []) shared.push(decodeXml((si.match(/<t[^>]*>([\s\S]*?)<\/t>/g) ?? []).map((t) => t.replace(/<[^>]+>/g, '')).join('')));
  const sheetName = Object.keys(z).filter((k) => /^xl\/worksheets\/sheet\d+\.xml$/.test(k)).sort()[0];
  if (!sheetName) return [];
  const xml = strFromU8(z[sheetName]);
  const table: string[][] = [];
  for (const row of xml.match(/<row[^>]*>[\s\S]*?<\/row>/g) ?? []) {
    const cells: string[] = [];
    for (const c of row.match(/<c [^>]*?(?:\/>|>[\s\S]*?<\/c>)/g) ?? []) {
      const ref = c.match(/r="([A-Z]+)\d+"/)?.[1] ?? '';
      const col = [...ref].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1;
      const type = c.match(/t="(\w+)"/)?.[1];
      const v = c.match(/<v>([\s\S]*?)<\/v>/)?.[1];
      const inline = c.match(/<is>([\s\S]*?)<\/is>/)?.[1];
      const val = type === 's' && v != null ? shared[Number(v)] ?? '' : inline != null ? decodeXml(inline.replace(/<[^>]+>/g, '')) : decodeXml(v ?? '');
      if (col >= 0) cells[col] = val;
    }
    table.push(Array.from(cells, (x) => x ?? ''));
  }
  return toRows(table);
}
const decodeXml = (s: string) => s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d))).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
/** Audio files inside a zip: name → bytes (folders and Mac extras skipped). */
export function audioFromZip(buf: Uint8Array) {
  const z = unzipSync(buf, { filter: (f) => !f.name.startsWith('__MACOSX') && !f.name.split('/').pop()!.startsWith('.') && /\.(mp3|m4a|wav|ogg|aac)$/i.test(f.name) });
  return Object.entries(z).map(([name, data]) => ({ name: name.split('/').pop()!, data }));
}
/** Simplify for matching file names to cards: "Bom dia!.mp3" ~ "bom dia" ~ "bom-dia". */
export const matchKey = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\.[a-z0-9]+$/, '').replace(/[^a-z0-9]+/g, ' ').trim();

/** Achievements: earned from what the student actually does. */
export function badgesOf(s: Awaited<ReturnType<typeof pointsOf>>, act: { best: number }, extra: { coursesDone: number; packs: number }) {
  const list = [
    { id: 'first-lesson', icon: '🎬', name: 'First class', how: 'Finish your first lesson', got: s.lessons >= 1 },
    { id: 'ten-lessons', icon: '📚', name: 'Top student', how: 'Finish 10 lessons', got: s.lessons >= 10 },
    { id: 'course', icon: '🎓', name: 'Course complete', how: 'Finish a whole course', got: extra.coursesDone >= 1 },
    { id: 'words-10', icon: '🃏', name: 'First words', how: 'Learn 10 flashcards', got: s.learned >= 10 },
    { id: 'words-100', icon: '🗣️', name: '100 words', how: 'Learn 100 flashcards', got: s.learned >= 100 },
    { id: 'mastered-25', icon: '⭐', name: 'Sticky words', how: 'Master 25 cards (3 weeks without forgetting)', got: s.mastered >= 25 },
    { id: 'streak-3', icon: '🔥', name: 'On a roll', how: 'Practise 3 days in a row', got: act.best >= 3 },
    { id: 'streak-7', icon: '🚋', name: 'Tram 28 regular', how: 'Practise 7 days in a row', got: act.best >= 7 },
    { id: 'streak-30', icon: '🏆', name: '30-day habit', how: 'Practise 30 days in a row', got: act.best >= 30 },
    { id: 'collector', icon: '📝', name: 'Collector', how: 'Save 10 phrases from your lessons', got: s.saved >= 10 },
    { id: 'first-post', icon: '💬', name: 'First post', how: 'Write your first community post', got: s.posts >= 1 },
    { id: 'helper', icon: '🤝', name: 'Helping hand', how: 'Reply 5 times in the community', got: s.replies >= 5 },
  ];
  return list;
}

/** An example sentence as HTML, with the card's phrase highlighted: *between stars*, or found in the sentence. */
export function markExample(ex: string, pt: string) {
  const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  if (/\*[^*]+\*/.test(ex)) return esc(ex).replace(/\*([^*]+)\*/g, '<mark>$1</mark>');
  const key = pt.trim().replace(/[.!?…]+$/, '');
  const i = key.length > 1 ? ex.toLowerCase().indexOf(key.toLowerCase()) : -1;
  return i < 0 ? esc(ex) : `${esc(ex.slice(0, i))}<mark>${esc(ex.slice(i, i + key.length))}</mark>${esc(ex.slice(i + key.length))}`;
}
