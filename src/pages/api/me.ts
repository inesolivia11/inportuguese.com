import type { APIRoute } from 'astro';
import { json, currentUser } from '../../lib/server';
export const prerender = false;
export const GET: APIRoute = async ({ request }) => {
  const u = await currentUser(request);
  return json(u ? { signedIn: true, name: u.name, email: u.email } : { signedIn: false }, 200);
};
