// The question thread under a 1-1 lesson: the student asks, Inês replies. Each side gets an email.
import type { APIRoute } from 'astro';
import { E, json, currentUser, sameOrigin, rateLimit } from '../../../lib/server';
import { getLesson, canSee, mailInes, mailStudentReply } from '../../../lib/private';

export const prerender = false;
export const POST: APIRoute = async ({ request }) => {
  if (!sameOrigin(request)) return json({ error: 'forbidden' }, 403);
  const user = await currentUser(request);
  if (!user) return json({ error: 'signed_out' }, 401);
  const b = (await request.json().catch(() => ({}))) as { lesson?: number; body?: string; remove?: number };
  const l = await getLesson(Number(b.lesson));
  if (!l || !canSee(user, l)) return json({ error: 'no_access' }, 403);
  if (b.remove) {
    await E.DB.prepare('DELETE FROM private_lesson_messages WHERE id = ? AND lesson_id = ? AND (user_id = ? OR ? = 1)').bind(Number(b.remove), l.id, user.id, user.is_admin ? 1 : 0).run();
    return json({ ok: true });
  }
  const body = String(b.body ?? '').trim().slice(0, 3000);
  if (!body) return json({ error: 'empty' }, 400);
  if (!(await rateLimit(`pmsg:${user.id}`, 30, 3600))) return json({ error: 'slow_down' }, 429);
  await E.DB.prepare('INSERT INTO private_lesson_messages (lesson_id, user_id, body) VALUES (?, ?, ?)').bind(l.id, user.id, body).run();
  if (user.is_admin) {
    const s = await E.DB.prepare('SELECT email FROM users WHERE id = ?').bind(l.user_id).first<{ email: string }>();
    if (s) await mailStudentReply(s.email, l).catch(() => {});
  } else {
    await mailInes(`New question: ${l.title}`, 'A new question', `${user.name || user.email} asked: "${body.slice(0, 200)}"`, `${E.SITE_URL}/admin/students/${user.id}/lessons/${l.id}/`).catch(() => {});
  }
  return json({ ok: true });
};
