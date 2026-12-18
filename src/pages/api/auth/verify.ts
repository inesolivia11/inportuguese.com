import type { APIRoute } from 'astro';
import { E, json, cleanEmail, sameOrigin, sha256, now, createSession } from '../../../lib/server';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  if (!sameOrigin(request)) return json({ error: 'forbidden' }, 403);
  const body = await request.json().catch(() => ({})) as Record<string, unknown>;
  const email = cleanEmail(body.email);
  const code = String(body.code ?? '').replace(/\D/g, '');
  if (!email || code.length !== 6) return json({ error: 'invalid' }, 400);

  const row = await E.DB.prepare('SELECT rowid, code_hash, expires_at, attempts FROM login_codes WHERE email = ? ORDER BY created_at DESC LIMIT 1')
    .bind(email).first<{ rowid: number; code_hash: string; expires_at: number; attempts: number }>();
  if (!row || row.expires_at < now() || row.attempts >= 5) return json({ error: 'expired' }, 400);
  if (row.code_hash !== (await sha256(`${email}:${code}`))) {
    await E.DB.prepare('UPDATE login_codes SET attempts = attempts + 1 WHERE rowid = ?').bind(row.rowid).run();
    return json({ error: 'wrong_code' }, 400);
  }
  await E.DB.prepare('DELETE FROM login_codes WHERE email = ?').bind(email).run();
  const user = await E.DB.prepare('SELECT id, is_admin FROM users WHERE email = ?').bind(email).first<{ id: number; is_admin: number }>();
  if (!user) return json({ error: 'no_account' }, 400);
  await E.DB.prepare('UPDATE users SET last_login_at = ? WHERE id = ?').bind(now(), user.id).run();
  return new Response(JSON.stringify({ ok: true, admin: !!user.is_admin }), { headers: { 'content-type': 'application/json', 'set-cookie': await createSession(user.id) } });
};
