// Stripe calls this after a payment. Only verified events grant access.
import type { APIRoute } from 'astro';
import { E } from '../../../lib/server';
import { verifyStripeSignature } from '../../../lib/stripe';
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
  return new Response('ok');
};
