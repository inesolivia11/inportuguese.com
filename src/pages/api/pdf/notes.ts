// The student's own notes on a PDF in the editor (saved as drawing data; the PDF itself is never changed).
import type { APIRoute } from 'astro';
import { E, json, currentUser, sameOrigin, rateLimit } from '../../../lib/server';
import { fileAccess } from '../../../lib/files';

export const prerender = false;
export const GET: APIRoute = async ({ request, url }) => {
  const user = await currentUser(request);
  if (!user) return json({ error: 'signed_out' }, 401);
  const id = Number(url.searchParams.get('file'));
  if (!(await fileAccess(user, id)).ok) return json({ error: 'no_access' }, 403);
  const r = await E.DB.prepare('SELECT data, updated_at FROM pdf_notes WHERE user_id = ? AND file_id = ?').bind(user.id, id).first<{ data: string; updated_at: number }>();
  return json({ data: r ? JSON.parse(r.data) : null, updated_at: r?.updated_at ?? null });
};
export const POST: APIRoute = async ({ request }) => {
  if (!sameOrigin(request)) return json({ error: 'forbidden' }, 403);
  const user = await currentUser(request);
  if (!user) return json({ error: 'signed_out' }, 401);
  const raw = await request.text();
  if (raw.length > 3_000_000) return json({ error: 'too_big' }, 413);
  let b: { file?: number; data?: unknown };
  try { b = JSON.parse(raw); } catch { return json({ error: 'invalid' }, 400); }
  const id = Number(b.file);
  if (!(await fileAccess(user, id)).ok) return json({ error: 'no_access' }, 403);
  if (!(await rateLimit(`pdfnotes:${user.id}`, 600, 3600))) return json({ error: 'slow_down' }, 429);
  await E.DB.prepare(`INSERT INTO pdf_notes (user_id, file_id, data, updated_at) VALUES (?1, ?2, ?3, unixepoch())
    ON CONFLICT (user_id, file_id) DO UPDATE SET data = ?3, updated_at = unixepoch()`).bind(user.id, id, JSON.stringify(b.data ?? {})).run();
  return json({ ok: true });
};
