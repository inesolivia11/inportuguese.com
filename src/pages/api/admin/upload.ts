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
  if (url.searchParams.get('mp') === 'part') {
    const key = url.searchParams.get('key'), uploadId = url.searchParams.get('uploadId') ?? '', n = Number(url.searchParams.get('n'));
    if (!okKey(key) || !Number.isInteger(n) || n < 1 || n > 10000 || !request.body) return json({ error: 'bad' }, 400);
    const part = await E.FILES.resumeMultipartUpload(key!, uploadId).uploadPart(n, request.body);
    return json({ partNumber: part.partNumber, etag: part.etag });
  }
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

// Big files (long course videos): uploaded in 50 MB parts straight into R2, so there is no 95 MB limit.
//   POST ?mp=create&name=…           → { key, uploadId }
//   PUT  ?mp=part&key&uploadId&n=1…  → { partNumber, etag }   (body = one part)
//   POST ?mp=complete  { key, uploadId, parts, name, size, type } → same reply as a normal private upload
const BIG_MAX = 5 * 1024 * 1024 * 1024;
const okKey = (k: string | null) => !!k && /^files\/[a-f0-9]{16}\/[^/]{1,140}$/.test(k);

export const POST: APIRoute = async ({ request, url }) => {
  if (!sameOrigin(request) || !(await requireAdmin(request))) return json({ error: 'forbidden' }, 403);
  const mp = url.searchParams.get('mp');
  if (mp === 'create') {
    const name = (url.searchParams.get('name') ?? 'ficheiro').replace(/[\\/\u0000-\u001f]/g, '_').slice(0, 140);
    const size = Number(url.searchParams.get('size') ?? 0);
    if (size > BIG_MAX) return json({ error: 'too_big' }, 413);
    const type = url.searchParams.get('type') || 'application/octet-stream';
    const key = `files/${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}/${name}`;
    const up = await E.FILES.createMultipartUpload(key, { httpMetadata: { contentType: type } });
    return json({ key: up.key, uploadId: up.uploadId });
  }
  if (mp === 'complete') {
    const b = await request.json<{ key: string; uploadId: string; parts: { partNumber: number; etag: string }[]; size: number }>().catch(() => null);
    if (!b || !okKey(b.key) || !Array.isArray(b.parts) || !b.parts.length) return json({ error: 'bad' }, 400);
    await E.FILES.resumeMultipartUpload(b.key, b.uploadId).complete(b.parts);
    const name = b.key.split('/').pop()!;
    const kind = kindOf(name);
    const row = await E.DB.prepare('INSERT INTO files (r2_key, name, kind, size) VALUES (?, ?, ?, ?) RETURNING id').bind(b.key, name, kind, Number(b.size) || 0).first<{ id: number }>();
    return json({ id: row!.id, name, kind, size: Number(b.size) || 0 });
  }
  if (mp === 'abort') {
    const b = await request.json<{ key: string; uploadId: string }>().catch(() => null);
    if (b && okKey(b.key)) await E.FILES.resumeMultipartUpload(b.key, b.uploadId).abort().catch(() => {});
    return json({ ok: true });
  }
  return json({ error: 'bad' }, 400);
};
