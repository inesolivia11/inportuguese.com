// Shows a profile picture to signed-in students (the community and questions show who wrote what).
import type { APIRoute } from 'astro';
import { E, currentUser } from '../../../lib/server';

export const prerender = false;
export const GET: APIRoute = async ({ request, params }) => {
  if (!(await currentUser(request))) return new Response(null, { status: 401 });
  const u = await E.DB.prepare('SELECT avatar_key FROM users WHERE id = ?').bind(Number(params.id)).first<{ avatar_key: string | null }>();
  const obj = u?.avatar_key ? await E.FILES.get(u.avatar_key) : null;
  if (!obj) return new Response(null, { status: 404 });
  const h = new Headers(); obj.writeHttpMetadata(h);
  h.set('cache-control', 'private, max-age=31536000, immutable');
  return new Response(obj.body, { headers: h });
};
