// Questions under a lesson. Everyone in the course sees them; Inês can reply and hide.
import type { APIRoute } from 'astro';
import { E, json, currentUser, sameOrigin, rateLimit } from '../../../lib/server';
import { courseOfLesson, hasCourseAccess } from '../../../lib/courses';

export const prerender = false;
export const POST: APIRoute = async ({ request }) => {
  if (!sameOrigin(request)) return json({ error: 'forbidden' }, 403);
  const user = await currentUser(request);
  if (!user) return json({ error: 'signed_out' }, 401);
  const b = (await request.json().catch(() => ({}))) as { lesson?: number; body?: string; parent?: number; hide?: number };
  if (b.hide && user.is_admin) {
    await E.DB.prepare('UPDATE lesson_comments SET hidden = 1 WHERE id = ?').bind(Number(b.hide)).run();
    return json({ ok: true });
  }
  const id = Number(b.lesson), text = String(b.body ?? '').trim().slice(0, 2000);
  if (!text) return json({ error: 'empty' }, 400);
  const c = id ? await courseOfLesson(id) : null;
  if (!c || !(await hasCourseAccess(user, c))) return json({ error: 'no_access' }, 403);
  if (!(await rateLimit(`cm:${user.id}`, 20, 3600))) return json({ error: 'too_many' }, 429);
  const parent = Number(b.parent) || null;
  const row = await E.DB.prepare('INSERT INTO lesson_comments (lesson_id, user_id, parent_id, body) VALUES (?, ?, ?, ?) RETURNING id, created_at')
    .bind(id, user.id, parent, text).first<{ id: number; created_at: number }>();
  return json({ ok: true, id: row!.id });
};
