// A student's private notes on a lesson ("My notes" tab). Only they can see them.
import type { APIRoute } from 'astro';
import { E, json, currentUser, sameOrigin } from '../../../lib/server';
import { courseOfLesson, hasCourseAccess } from '../../../lib/courses';

export const prerender = false;
export const POST: APIRoute = async ({ request }) => {
  if (!sameOrigin(request)) return json({ error: 'forbidden' }, 403);
  const user = await currentUser(request);
  if (!user) return json({ error: 'signed_out' }, 401);
  const b = (await request.json().catch(() => ({}))) as { lesson?: number; body?: string };
  const id = Number(b.lesson);
  const c = id ? await courseOfLesson(id) : null;
  if (!c || (!c.free_preview && !(await hasCourseAccess(user, c)))) return json({ error: 'no_access' }, 403);
  const body = String(b.body ?? '').slice(0, 10000);
  if (body.trim()) await E.DB.prepare('INSERT INTO lesson_notes (user_id, lesson_id, body, updated_at) VALUES (?, ?, ?, unixepoch()) ON CONFLICT (user_id, lesson_id) DO UPDATE SET body = excluded.body, updated_at = excluded.updated_at').bind(user.id, id, body).run();
  else await E.DB.prepare('DELETE FROM lesson_notes WHERE user_id = ? AND lesson_id = ?').bind(user.id, id).run();
  return json({ ok: true });
};
