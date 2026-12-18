// Public images Inês uploads in the dashboard (pack covers, site photos). Private files never live under media/.
import type { APIRoute } from 'astro';
import { E } from '../../lib/server';
export const prerender = false;
export const GET: APIRoute = async ({ params, request }) => {
  const key = `media/${params.key ?? ''}`;
  if (key.includes('..')) return new Response('Not found', { status: 404 });
  const obj = await E.FILES.get(key, { onlyIf: request.headers });
  if (!obj) return new Response('Not found', { status: 404 });
  const headers = new Headers();
  obj.writeHttpMetadata(headers);
  headers.set('etag', obj.httpEtag);
  headers.set('cache-control', 'public, max-age=31536000, immutable'); // keys are unique per upload
  return new Response('body' in obj ? obj.body : null, { status: 'body' in obj ? 200 : 304, headers });
};
