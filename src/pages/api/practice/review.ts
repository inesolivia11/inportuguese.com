// A student answers a flashcard: 1 again · 2 hard · 3 good · 4 easy. Saves the next review date.
import type { APIRoute } from 'astro';
import { E, json, currentUser, sameOrigin, rateLimit } from '../../../lib/server';
import { canPractise, schedule, type Deck } from '../../../lib/practice';

export const prerender = false;
export const POST: APIRoute = async ({ request }) => {
  if (!sameOrigin(request)) return json({ error: 'forbidden' }, 403);
  const user = await currentUser(request);
  if (!user) return json({ error: 'signed_out' }, 401);
  const b = (await request.json().catch(() => ({}))) as { card?: number; rating?: number };
  const rating = Number(b.rating);
  if (![1, 2, 3, 4].includes(rating)) return json({ error: 'invalid' }, 400);
  const d = await E.DB.prepare('SELECT d.id, d.slug, d.title, d.subtitle, d.level, d.product_slug, d.owner_user_id, d.published, d.position FROM cards c JOIN decks d ON d.id = c.deck_id WHERE c.id = ?').bind(Number(b.card)).first<Deck>();
  if (!d || !(await canPractise(user, d))) return json({ error: 'no_access' }, 403);
  if (!(await rateLimit(`review:${user.id}`, 1500, 3600))) return json({ error: 'slow_down' }, 429);
  const prev = await E.DB.prepare('SELECT interval_days, ease, reps, lapses FROM card_reviews WHERE user_id = ? AND card_id = ?').bind(user.id, Number(b.card)).first<{ interval_days: number; ease: number; reps: number; lapses: number }>();
  const s = schedule(prev ?? null, rating as 1 | 2 | 3 | 4);
  const now = Math.floor(Date.now() / 1000);
  await E.DB.batch([
    E.DB.prepare(`INSERT INTO card_reviews (user_id, card_id, due_at, interval_days, ease, reps, lapses, last_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)
      ON CONFLICT (user_id, card_id) DO UPDATE SET due_at = ?3, interval_days = ?4, ease = ?5, reps = ?6, lapses = ?7, last_at = ?8`)
      .bind(user.id, Number(b.card), now + s.wait, s.interval_days, s.ease, s.reps, s.lapses, now),
    E.DB.prepare('INSERT INTO review_log (user_id, card_id, rating, at) VALUES (?, ?, ?, ?)').bind(user.id, Number(b.card), rating, now),
  ]);
  return json({ ok: true, wait: s.wait, interval: s.interval_days, reps: s.reps, ease: s.ease, lapses: s.lapses });
};
