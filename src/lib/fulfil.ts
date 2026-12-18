// Grants a pack after Stripe confirms payment. Safe to run twice for the same session.
import { E } from './server';
import { sendMail, layout, p, button } from './mail';

export async function fulfil(session: any) {
  if (session.payment_status !== 'paid') return 'not_paid';
  const slug = String(session.metadata?.slug ?? '');
  const email = String(session.customer_details?.email ?? session.customer_email ?? '').toLowerCase();
  const name = session.customer_details?.name ? String(session.customer_details.name).slice(0, 80) : null;
  if (!slug || !email) return 'missing';
  const product = await E.DB.prepare('SELECT title FROM products WHERE slug = ?').bind(slug).first<{ title: string }>();
  if (!product) return 'unknown_product';

  await E.DB.prepare('INSERT INTO users (email, name) VALUES (?, ?) ON CONFLICT(email) DO UPDATE SET name = COALESCE(users.name, excluded.name)').bind(email, name).run();
  const user = await E.DB.prepare('SELECT id FROM users WHERE email = ?').bind(email).first<{ id: number }>();
  const ins = await E.DB.prepare('INSERT OR IGNORE INTO purchases (user_id, product_slug, stripe_session_id, amount_cents, currency) VALUES (?, ?, ?, ?, ?)')
    .bind(user!.id, slug, session.id, session.amount_total ?? null, session.currency ?? null).run();
  if (ins.meta.changes) {
    await sendMail(email, `Your pack is ready: ${product.title}`,
      layout('Obrigada! Your pack is ready', p(`<b>${product.title}</b> is now in your Student area.`) + p('Sign in with this email address. You will get a 6-digit code, no password needed.') + button(`${E.SITE_URL}/sign-in/?next=/student/purchases/`, 'Open my Student area') + p('Your receipt comes from Stripe in a separate email.')),
      `${product.title} is now in your Student area: ${E.SITE_URL}/sign-in/?next=/student/purchases/ (sign in with this email). Beijinhos, Inês`);
  }
  return 'ok';
}
