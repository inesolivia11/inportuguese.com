// A private student hands in homework (TPC) for one of their 1-1 lessons.
//   PUT  ?lesson=ID&name=file.pdf   body = the file  → { id, name, size }
//   POST { remove: submissionId }                    → removes one of their own hand-ins
import type { APIRoute } from 'astro';
import { E, json, currentUser, sameOrigin, rateLimit } from '../../../lib/server';
import { kindOf } from '../../../lib/admin';
import { getLesson, HAND_MAX, HAND_FILES, HAND_TYPES, mailInes } from '../../../lib/private';

export const prerender = false;

export const PUT: APIRoute = async ({ request, url }) => {
  if (!sameOrigin(request)) return json({ error: 'forbidden' }, 403);
  const user = await currentUser(request);
  if (!user) return json({ error: 'signed_out' }, 401);
  const l = await getLesson(Number(url.searchParams.get('lesson')));
  if (!l || l.user_id !== user.id) return json({ error: 'no_access' }, 403);
  const name = (url.searchParams.get('name') ?? 'homework').replace(/[\\/\u0000-\u001f]/g, '_').slice(0, 140);
  const size = Number(request.headers.get('content-length') ?? 0);
  if (!request.body || !size) return json({ error: 'empty' }, 400);
  if (size > HAND_MAX) return json({ error: 'too_big' }, 413);
  if (!HAND_TYPES.test(name)) return json({ error: 'type' }, 415);
  const count = (await E.DB.prepare('SELECT COUNT(*) AS n FROM homework_submissions WHERE lesson_id = ?').bind(l.id).first<{ n: number }>())?.n ?? 0;
  if (count >= HAND_FILES) return json({ error: 'too_many' }, 409);
  if (!(await rateLimit(`handin:${user.id}`, 20, 3600))) return json({ error: 'slow_down' }, 429);
  const key = `files/${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}/${name}`;
  await E.FILES.put(key, request.body, { httpMetadata: { contentType: request.headers.get('content-type') || 'application/octet-stream' } });
  const f = await E.DB.prepare('INSERT INTO files (r2_key, name, kind, size) VALUES (?, ?, ?, ?) RETURNING id').bind(key, name, kindOf(name), size).first<{ id: number }>();
  const recent = await E.DB.prepare('SELECT 1 FROM homework_submissions WHERE lesson_id = ? AND created_at > unixepoch() - 600').bind(l.id).first();
  const row = await E.DB.prepare('INSERT INTO homework_submissions (lesson_id, file_id) VALUES (?, ?) RETURNING id').bind(l.id, f!.id).first<{ id: number }>();
  if (!recent) await mailInes(`Homework handed in: ${l.title}`, 'Homework handed in', `${user.name || user.email} handed in their homework for "${l.title}".`, `${E.SITE_URL}/admin/students/${user.id}/lessons/${l.id}/`).catch(() => {});
  return json({ id: row!.id, file_id: f!.id, name, size });
};

export const POST: APIRoute = async ({ request }) => {
  if (!sameOrigin(request)) return json({ error: 'forbidden' }, 403);
  const user = await currentUser(request);
  if (!user) return json({ error: 'signed_out' }, 401);
  const b = (await request.json().catch(() => ({}))) as { remove?: number };
  const h = await E.DB.prepare('SELECT h.id, h.file_id, f.r2_key FROM homework_submissions h JOIN private_lessons l ON l.id = h.lesson_id JOIN files f ON f.id = h.file_id WHERE h.id = ? AND l.user_id = ?')
    .bind(Number(b.remove), user.id).first<{ id: number; file_id: number; r2_key: string }>();
  if (!h) return json({ error: 'not_found' }, 404);
  await E.DB.prepare('DELETE FROM homework_submissions WHERE id = ?').bind(h.id).run();
  await E.FILES.delete(h.r2_key);
  await E.DB.prepare('DELETE FROM files WHERE id = ?').bind(h.file_id).run();
  return json({ ok: true });
};
