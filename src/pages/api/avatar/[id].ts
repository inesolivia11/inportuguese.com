// Shows a profile picture to signed-in students (the community and questions show who wrote what).
// ?s=128 gives the small copy (pictures saved before it existed fall back to the one file).
import type { APIRoute } from 'astro';
import { E, currentUser } from '../../../lib/server';

export const prerender = false;
export const GET: APIRoute = async ({ request, params, url }) => {
  if (!(await currentUser(request))) return new Response(null, { status: 401 });
  const u = await E.DB.prepare('SELECT avatar_key FROM users WHERE id = ?').bind(Number(params.id)).first<{ avatar_key: string | null }>();
  if (!u?.avatar_key) return new Response(null, { status: 404 });
  const small = url.searchParams.get('s') === '128' ? await E.FILES.get(u.avatar_key.replace(/(\.[a-z]+)$/, '-128$1')) : null;
  const obj = small ?? (await E.FILES.get(u.avatar_key));
  if (!obj) return new Response(null, { status: 404 });
  const h = new Headers(); obj.writeHttpMetadata(h);
  h.set('cache-control', 'private, max-age=31536000, immutable');
  return new Response(obj.body, { headers: h });
};
