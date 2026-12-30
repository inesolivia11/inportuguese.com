// "Ask Inês" from the PDF editor: the student's question about a page, with a picture of that page (and their notes).
import type { APIRoute } from 'astro';
import { E, json, currentUser, sameOrigin, rateLimit } from '../../../lib/server';
import { fileAccess } from '../../../lib/files';
import { sendMail, layout, button, p } from '../../../lib/mail';

export const prerender = false;
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
export const POST: APIRoute = async ({ request }) => {
  if (!sameOrigin(request)) return json({ error: 'forbidden' }, 403);
  const user = await currentUser(request);
  if (!user) return json({ error: 'signed_out' }, 401);
  const raw = await request.text();
  if (raw.length > 3_500_000) return json({ error: 'too_big' }, 413);
  let b: { file?: number; page?: number; body?: string; snapshot?: string };
  try { b = JSON.parse(raw); } catch { return json({ error: 'invalid' }, 400); }
  const id = Number(b.file), page = Math.max(1, Math.min(9999, Number(b.page) || 1));
  const body = String(b.body ?? '').trim().slice(0, 3000);
  if (!body) return json({ error: 'empty' }, 400);
  if (!(await fileAccess(user, id)).ok) return json({ error: 'no_access' }, 403);
  if (!(await rateLimit(`ask:${user.id}`, 20, 3600))) return json({ error: 'slow_down' }, 429);
  const f = await E.DB.prepare('SELECT name FROM files WHERE id = ?').bind(id).first<{ name: string }>();
  let snapId: number | null = null, snapKey: string | null = null;
  const m = /^data:image\/(jpeg|png);base64,([A-Za-z0-9+/=]+)$/.exec(b.snapshot ?? '');
  if (m) {
    const bytes = Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0));
    snapKey = `files/${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}/question-page-${page}.${m[1] === 'png' ? 'png' : 'jpg'}`;
    await E.FILES.put(snapKey, bytes, { httpMetadata: { contentType: `image/${m[1]}` } });
    snapId = (await E.DB.prepare('INSERT INTO files (r2_key, name, kind, size) VALUES (?, ?, ?, ?) RETURNING id').bind(snapKey, `question-page-${page}.${m[1] === 'png' ? 'png' : 'jpg'}`, 'image', bytes.byteLength).first<{ id: number }>())!.id;
  }
  await E.DB.prepare('INSERT INTO pdf_questions (user_id, file_id, page, body, snapshot_key) VALUES (?, ?, ?, ?, ?)').bind(user.id, id, page, body, snapKey).run();
  const who = user.name || user.email;
  const ok = await sendMail(E.REPLY_TO, `Question from ${who}: ${f?.name ?? 'a PDF'}, page ${page}`,
    layout({ label: 'Student area', title: 'A new question', intro: `${esc(who)} has a question about page ${page} of "${esc(f?.name ?? 'a PDF')}".`,
      body: p(esc(body).replace(/\n/g, '<br>')) + (snapId ? button(`${E.SITE_URL}/api/files/${snapId}?view`, 'See the page') : '') + p(`Just reply to this email to answer ${esc(who.split(/[\s@]/)[0])}.`), signoff: false }),
    `${who} asked about page ${page} of "${f?.name}":\n\n${body}\n\n${snapId ? `See the page: ${E.SITE_URL}/api/files/${snapId}?view\n` : ''}Reply to this email to answer.`, user.email);
  return json({ ok });
};
