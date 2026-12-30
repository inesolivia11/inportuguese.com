// Profile picture: POST two square copies made in the browser (512 px "big" and 128 px "small"), DELETE to remove.
// The small one is used in the menu bar and the community, the big one on the Account page.
import type { APIRoute } from 'astro';
import { E, json, currentUser, sameOrigin, rateLimit, type User } from '../../../lib/server';

export const prerender = false;
const TYPES: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const smallKey = (key: string) => key.replace(/(\.[a-z]+)$/, '-128$1');

async function drop(user: User) {
  if (!user.avatar_key) return;
  await E.FILES.delete([user.avatar_key, smallKey(user.avatar_key)]);
}
export const POST: APIRoute = async ({ request }) => {
  if (!sameOrigin(request)) return json({ error: 'forbidden' }, 403);
  const user = await currentUser(request);
  if (!user) return json({ error: 'signed_out' }, 401);
  const size = Number(request.headers.get('content-length') ?? 0);
  if (!size || size > 2_000_000) return json({ error: 'too_big' }, 413);
  if (!(await rateLimit(`avatar:${user.id}`, 20, 3600))) return json({ error: 'slow_down' }, 429);
  const fd = await request.formData().catch(() => null);
  const big = fd?.get('big'), small = fd?.get('small');
  if (!(big instanceof File) || !(small instanceof File) || !TYPES[big.type] || !TYPES[small.type]) return json({ error: 'type' }, 415);
  if (big.size > 1_500_000 || small.size > 300_000) return json({ error: 'too_big' }, 413);
  const key = `avatars/${user.id}-${crypto.randomUUID().slice(0, 8)}.${TYPES[big.type]}`;
  await E.FILES.put(key, await big.arrayBuffer(), { httpMetadata: { contentType: big.type } });
  await E.FILES.put(smallKey(key), await small.arrayBuffer(), { httpMetadata: { contentType: small.type } });
  await drop(user);
  await E.DB.prepare('UPDATE users SET avatar_key = ? WHERE id = ?').bind(key, user.id).run();
  return json({ ok: true });
};
export const DELETE: APIRoute = async ({ request }) => {
  if (!sameOrigin(request)) return json({ error: 'forbidden' }, 403);
  const user = await currentUser(request);
  if (!user) return json({ error: 'signed_out' }, 401);
  await drop(user);
  await E.DB.prepare('UPDATE users SET avatar_key = NULL WHERE id = ?').bind(user.id).run();
  return json({ ok: true });
};
