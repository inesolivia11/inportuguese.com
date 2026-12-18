// Public files Inês uploads in the dashboard (pack covers, site photos, review videos). Private files never live under media/.
import type { APIRoute } from 'astro';
import { E } from '../../lib/server';
export const prerender = false;
export const GET: APIRoute = async ({ params, request }) => {
  const key = `media/${params.key ?? ''}`;
  if (key.includes('..')) return new Response('Not found', { status: 404 });
  const rangeHeader = request.headers.get('range');
  const m = rangeHeader?.match(/^bytes=(\d*)-(\d*)$/);
  if (m) {
    const head = await E.FILES.head(key);
    if (!head) return new Response('Not found', { status: 404 });
    const size = head.size;
    let start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
    let end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : m[1] ? size - 1 : size - 1;
    if (start >= size || start > end) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${size}` } });
    const obj = await E.FILES.get(key, { range: { offset: start, length: end - start + 1 } });
    if (!obj) return new Response('Not found', { status: 404 });
    const headers = new Headers();
    obj.writeHttpMetadata(headers);
    headers.set('content-range', `bytes ${start}-${end}/${size}`);
    headers.set('content-length', String(end - start + 1));
    headers.set('accept-ranges', 'bytes');
    headers.set('cache-control', 'public, max-age=31536000, immutable');
    return new Response(obj.body, { status: 206, headers });
  }
  const obj = await E.FILES.get(key, { onlyIf: request.headers });
  if (!obj) return new Response('Not found', { status: 404 });
  const headers = new Headers();
  obj.writeHttpMetadata(headers);
  headers.set('etag', obj.httpEtag);
  headers.set('accept-ranges', 'bytes');
  headers.set('cache-control', 'public, max-age=31536000, immutable'); // keys are unique per upload
  return new Response('body' in obj ? obj.body : null, { status: 'body' in obj ? 200 : 304, headers });
};
