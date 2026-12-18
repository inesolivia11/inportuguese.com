// Polled by the success page. When the purchase is in, the buyer is signed in straight away
// (only within 2 hours of buying, and only by whoever holds this Stripe session id).
import type { APIRoute } from 'astro';
import { E, json, createSession, currentUser, now } from '../../lib/server';

export const prerender = false;

export const GET: APIRoute = async ({ request, url }) => {
  const id = url.searchParams.get('session_id') ?? '';
  if (!/^cs_(test|live)_[A-Za-z0-9]+$/.test(id)) return json({ status: 'invalid' }, 400);
  const row = await E.DB.prepare('SELECT user_id, created_at FROM purchases WHERE stripe_session_id = ?').bind(id).first<{ user_id: number; created_at: number }>();
  if (!row) return json({ status: 'pending' });
  const headers: Record<string, string> = {};
  const signedIn = await currentUser(request);
  if (!signedIn && row.created_at > now() - 7200) headers['set-cookie'] = await createSession(row.user_id);
  return new Response(JSON.stringify({ status: 'ready' }), { headers: { 'content-type': 'application/json', ...headers } });
};
