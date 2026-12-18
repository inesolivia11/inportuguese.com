import type { APIRoute } from 'astro';
import { endSession } from '../../../lib/server';

export const prerender = false;
export const POST: APIRoute = async ({ request }) =>
  new Response(null, { status: 303, headers: { location: '/', 'set-cookie': await endSession(request) } });
