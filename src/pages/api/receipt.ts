// Opens the Stripe receipt for one of the signed-in student's purchases.
import type { APIRoute } from 'astro';
import { E, currentUser } from '../../lib/server';
import { stripe, stripeReady } from '../../lib/stripe';

export const prerender = false;

export const GET: APIRoute = async ({ request }) => {
  const url = new URL(request.url);
  const user = await currentUser(request);
  if (!user) return Response.redirect(new URL('/sign-in/?next=/student/purchases/', url), 303);
  const slug = url.searchParams.get('pack') ?? '';
  const row = await E.DB.prepare('SELECT stripe_session_id FROM purchases WHERE user_id = ? AND product_slug = ? ORDER BY created_at DESC LIMIT 1')
    .bind(user.id, slug).first<{ stripe_session_id: string }>();
  const fail = Response.redirect(new URL('/student/purchases/?receipt=missing', url), 303);
  if (!row || !stripeReady() || !row.stripe_session_id.startsWith('cs_')) return fail;
  try {
    const s = await stripe(`checkout/sessions/${row.stripe_session_id}?expand[]=payment_intent.latest_charge&expand[]=invoice`);
    const link = s.invoice?.hosted_invoice_url ?? s.payment_intent?.latest_charge?.receipt_url;
    return link ? Response.redirect(link, 303) : fail;
  } catch { return fail; }
};
