// Private file download from R2. Allowed if the file belongs to a pack the student bought,
// was shared with them, or the user is Inês (admin).
import type { APIRoute } from 'astro';
import { E, currentUser, now } from '../../../lib/server';

export const prerender = false;

export const GET: APIRoute = async ({ request, params }) => {
  const user = await currentUser(request);
  if (!user) return new Response('Please sign in', { status: 401 });
  const id = Number(params.id);
  const file = await E.DB.prepare('SELECT id, r2_key, name FROM files WHERE id = ?').bind(id).first<{ id: number; r2_key: string; name: string }>();
  if (!file) return new Response('Not found', { status: 404 });

  let share: { id: number } | null = null;
  if (!user.is_admin) {
    const bought = await E.DB.prepare(
      'SELECT 1 FROM purchases p JOIN product_files pf ON pf.product_slug = p.product_slug WHERE p.user_id = ? AND pf.file_id = ? LIMIT 1'
    ).bind(user.id, id).first();
    share = await E.DB.prepare('SELECT id FROM shares WHERE user_id = ? AND file_id = ? LIMIT 1').bind(user.id, id).first<{ id: number }>();
    if (!bought && !share) return new Response('Not found', { status: 404 });
  }
  const obj = await E.FILES.get(file.r2_key);
  if (!obj) return new Response('File missing', { status: 404 });
  if (share) await E.DB.prepare('UPDATE shares SET downloaded_at = COALESCE(downloaded_at, ?) WHERE id = ?').bind(now(), share.id).run();

  const inline = new URL(request.url).searchParams.has('view');
  const headers = new Headers();
  obj.writeHttpMetadata(headers);
  headers.set('content-disposition', `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(file.name)}`);
  headers.set('cache-control', 'private, no-store');
  return new Response(obj.body, { headers });
};
