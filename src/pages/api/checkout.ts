// Creates a Stripe Checkout session for one pack. The price always comes from the database, never the browser.
import type { APIRoute } from 'astro';
import { E, json, currentUser, sameOrigin, rateLimit, clientIp } from '../../lib/server';
import { stripe, stripeReady } from '../../lib/stripe';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  if (!sameOrigin(request)) return json({ error: 'forbidden' }, 403);
  if (!stripeReady()) return json({ error: 'checkout_not_ready' }, 503);
  if (!(await rateLimit(`checkout:${clientIp(request)}`, 20, 3600))) return json({ error: 'too_many' }, 429);
  const body = await request.json().catch(() => ({})) as { slug?: string };
  const product = await E.DB.prepare('SELECT slug, title, price_cents, currency FROM products WHERE slug = ? AND active = 1')
    .bind(String(body.slug ?? '')).first<{ slug: string; title: string; price_cents: number; currency: string }>();
  if (!product) return json({ error: 'not_found' }, 404);
  const user = await currentUser(request);
  if (user && (await E.DB.prepare('SELECT 1 FROM purchases WHERE user_id = ? AND product_slug = ?').bind(user.id, product.slug).first())) return json({ error: 'owned' }, 409);
  const site = E.SITE_URL;

  const session = await stripe('checkout/sessions', {
    mode: 'payment',
    line_items: { 0: { quantity: 1, price_data: { currency: product.currency, unit_amount: product.price_cents, product_data: { name: product.title } } } },
    customer_email: user?.email,
    customer_creation: 'always',
    invoice_creation: { enabled: 'true' },
    billing_address_collection: 'auto',
    metadata: { slug: product.slug, user_id: user ? String(user.id) : '' },
    payment_intent_data: { metadata: { slug: product.slug } },
    success_url: `${site}/checkout/success/?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${site}/checkout/cancelled/?pack=${product.slug}`,
    // Required box at checkout: access starts now, which ends the 14-day withdrawal right (EU digital content)
    ...(E.STRIPE_TOS === 'on' ? {
      consent_collection: { terms_of_service: 'required' },
      custom_text: { terms_of_service_acceptance: { message: `I agree to the [Terms of sale](${site}/legal/terms/) and ask for access to start straight away. I understand that this ends my 14-day right of withdrawal.` } },
    } : {}),
  });
  return json({ url: session.url });
};
