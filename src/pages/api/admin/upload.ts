// Dashboard uploads. The file is streamed straight into R2 (no size juggling in memory).
//   to=private → a student/pack file (only downloadable by people with access)
//   to=media   → a public image or PDF for the website
import type { APIRoute } from 'astro';
import { E, json, sameOrigin } from '../../../lib/server';
import { requireAdmin, kindOf } from '../../../lib/admin';

export const prerender = false;
const MAX = 95 * 1024 * 1024;

export const PUT: APIRoute = async ({ request, url }) => {
  if (!sameOrigin(request) || !(await requireAdmin(request))) return json({ error: 'forbidden' }, 403);
  const to = url.searchParams.get('to');
  const name = (url.searchParams.get('name') ?? 'ficheiro').replace(/[\\/\u0000-\u001f]/g, '_').slice(0, 140);
  const size = Number(request.headers.get('content-length') ?? 0);
  if (!request.body || !size) return json({ error: 'empty' }, 400);
  if (size > MAX) return json({ error: 'too_big' }, 413);
  const type = request.headers.get('content-type') || 'application/octet-stream';
  const id = crypto.randomUUID().replace(/-/g, '').slice(0, 16);

  if (to === 'media') {
    if (!/^image\/|^video\/(mp4|quicktime|webm)$|^application\/pdf$/.test(type)) return json({ error: 'type' }, 415);
    const safe = name.toLowerCase().replace(/[^a-z0-9.]+/g, '-');
    const key = `media/${id}-${safe}`;
    await E.FILES.put(key, request.body, { httpMetadata: { contentType: type } });
    return json({ key, path: `/${key}` });
  }
  if (to === 'private') {
    const key = `files/${id}/${name}`;
    await E.FILES.put(key, request.body, { httpMetadata: { contentType: type } });
    const kind = kindOf(name);
    const row = await E.DB.prepare('INSERT INTO files (r2_key, name, kind, size) VALUES (?, ?, ?, ?) RETURNING id').bind(key, name, kind, size).first<{ id: number }>();
    return json({ id: row!.id, name, kind, size });
  }
  return json({ error: 'bad_target' }, 400);
};
