// "Save to Practice": copies phrases from a course lesson (or one phrase) into the student's "My phrases" deck.
//   { lesson: id }            → all phrases of that lesson
//   { phrase: id }            → one phrase
//   { remove: cardId }        → take a card out of "My phrases"
import type { APIRoute } from 'astro';
import { E, json, currentUser, sameOrigin, rateLimit } from '../../../lib/server';
import { myPhrasesDeck } from '../../../lib/practice';
import { hasLessonAccess } from '../../../lib/courses';

export const prerender = false;
export const POST: APIRoute = async ({ request }) => {
  if (!sameOrigin(request)) return json({ error: 'forbidden' }, 403);
  const user = await currentUser(request);
  if (!user) return json({ error: 'signed_out' }, 401);
  const b = (await request.json().catch(() => ({}))) as { lesson?: number; phrase?: number; remove?: number };
  const deck = await myPhrasesDeck(user);
  if (b.remove) {
    await E.DB.prepare('DELETE FROM cards WHERE id = ? AND deck_id = ?').bind(Number(b.remove), deck.id).run();
    return json({ ok: true });
  }
  if (!(await rateLimit(`save:${user.id}`, 300, 3600))) return json({ error: 'slow_down' }, 429);
  const rows = b.phrase
    ? (await E.DB.prepare('SELECT id, lesson_id, pt, en FROM lesson_phrases WHERE id = ?').bind(Number(b.phrase)).all<{ id: number; lesson_id: number; pt: string; en: string }>()).results
    : (await E.DB.prepare('SELECT id, lesson_id, pt, en FROM lesson_phrases WHERE lesson_id = ? ORDER BY position, id').bind(Number(b.lesson)).all<{ id: number; lesson_id: number; pt: string; en: string }>()).results;
  if (!rows.length) return json({ error: 'not_found' }, 404);
  if (!(await hasLessonAccess(user, rows[0].lesson_id))) return json({ error: 'no_access' }, 403);
  const have = new Set((await E.DB.prepare('SELECT pt FROM cards WHERE deck_id = ?').bind(deck.id).all<{ pt: string }>()).results.map((r) => r.pt.trim().toLowerCase()));
  const max = (await E.DB.prepare('SELECT COALESCE(MAX(position), 0) AS m FROM cards WHERE deck_id = ?').bind(deck.id).first<{ m: number }>())?.m ?? 0;
  const add = rows.filter((r) => !have.has(r.pt.trim().toLowerCase()));
  if (add.length) await E.DB.batch(add.map((r, i) => E.DB.prepare('INSERT INTO cards (deck_id, pt, en, position) VALUES (?, ?, ?, ?)').bind(deck.id, r.pt, r.en, max + 1 + i)));
  return json({ ok: true, added: add.length, already: rows.length - add.length });
};
