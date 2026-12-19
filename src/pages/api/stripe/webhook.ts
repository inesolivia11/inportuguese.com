// Stripe calls this after a payment. Only verified events grant access.
import type { APIRoute } from 'astro';
import { E } from '../../../lib/server';
import { verifyStripeSignature, stripe } from '../../../lib/stripe';
import { fulfil } from '../../../lib/fulfil';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  const payload = await request.text();
  if (!E.STRIPE_WEBHOOK_SECRET || !(await verifyStripeSignature(payload, request.headers.get('stripe-signature'), E.STRIPE_WEBHOOK_SECRET)))
    return new Response('bad signature', { status: 400 });
  const event = JSON.parse(payload);
  if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') {
    const result = await fulfil(event.data.object);
    console.log('fulfil', event.id, result);
  }
  // A full refund removes the pack from the student's area. Partial refunds keep access.
  if (event.type === 'charge.refunded') {
    const charge = event.data.object;
    if (charge.refunded && charge.payment_intent) {
      const list = await stripe<{ data: { id: string }[] }>(`checkout/sessions?payment_intent=${encodeURIComponent(charge.payment_intent)}&limit=1`);
      const id = list.data[0]?.id;
      if (id) { await E.DB.prepare('DELETE FROM purchases WHERE stripe_session_id = ?').bind(id).run(); console.log('refund', event.id, id); }
    }
  }
  return new Response('ok');
};
