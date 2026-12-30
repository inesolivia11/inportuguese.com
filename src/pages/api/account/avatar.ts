// Profile picture: PUT a small square image (the page resizes it first), DELETE to remove it.
import type { APIRoute } from 'astro';
import { E, json, currentUser, sameOrigin, rateLimit } from '../../../lib/server';

export const prerender = false;
const TYPES: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

export const PUT: APIRoute = async ({ request }) => {
  if (!sameOrigin(request)) return json({ error: 'forbidden' }, 403);
  const user = await currentUser(request);
  if (!user) return json({ error: 'signed_out' }, 401);
  const type = (request.headers.get('content-type') ?? '').split(';')[0];
  if (!TYPES[type]) return json({ error: 'type' }, 415);
  const size = Number(request.headers.get('content-length') ?? 0);
  if (!size || size > 1_500_000) return json({ error: 'too_big' }, 413);
  if (!(await rateLimit(`avatar:${user.id}`, 20, 3600))) return json({ error: 'slow_down' }, 429);
  const key = `avatars/${user.id}-${crypto.randomUUID().slice(0, 8)}.${TYPES[type]}`;
  await E.FILES.put(key, await request.arrayBuffer(), { httpMetadata: { contentType: type } });
  if (user.avatar_key) await E.FILES.delete(user.avatar_key);
  await E.DB.prepare('UPDATE users SET avatar_key = ? WHERE id = ?').bind(key, user.id).run();
  return json({ ok: true, url: `/api/avatar/${user.id}?v=${key.slice(-8)}` });
};
export const DELETE: APIRoute = async ({ request }) => {
  if (!sameOrigin(request)) return json({ error: 'forbidden' }, 403);
  const user = await currentUser(request);
  if (!user) return json({ error: 'signed_out' }, 401);
  if (user.avatar_key) await E.FILES.delete(user.avatar_key);
  await E.DB.prepare('UPDATE users SET avatar_key = NULL WHERE id = ?').bind(user.id).run();
  return json({ ok: true });
};
