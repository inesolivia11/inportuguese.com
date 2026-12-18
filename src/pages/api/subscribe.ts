// Free PDF and group waiting list sign-ups.
// The free PDF is always emailed. The person goes into Kit only if they ticked the consent box
// (free PDF form) or asked to join the waiting list.
import type { APIRoute } from 'astro';
import { E, json, cleanEmail, EMAIL_RE, rateLimit, clientIp, sameOrigin } from '../../lib/server';
import { kitSubscribe } from '../../lib/kit';
import { sendMail, layout, p, button } from '../../lib/mail';

export const prerender = false;
const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1'];

export const POST: APIRoute = async ({ request }) => {
  if (!sameOrigin(request)) return json({ error: 'forbidden' }, 403);
  const body = await request.json().catch(() => ({})) as Record<string, unknown>;
  const email = cleanEmail(body.email);
  if (!EMAIL_RE.test(email)) return json({ error: 'invalid_email' }, 400);
  if (!(await rateLimit(`sub:${clientIp(request)}`, 10, 3600)) || !(await rateLimit(`sub:${email}`, 3, 3600))) return json({ error: 'too_many' }, 429);

  if (body.tag === 'lessons-waitlist') {
    const level = LEVELS.includes(String(body.level)) ? String(body.level) : '';
    await kitSubscribe(email, E.KIT_TAG_WAITLIST, level ? { level } : {});
    await sendMail(email, "You're on the group class waiting list",
      layout("You're on the waiting list", p(`Obrigada! I've added you to the waiting list for <b>${level || 'group'}</b> classes.`) + p("As soon as three students of your level are ready, I'll email you to open the group.")),
      `You're on the waiting list for ${level || 'group'} classes. I'll email you when your group opens. Beijinhos, Inês`);
    return json({ ok: true });
  }

  const pdf = `${E.SITE_URL}/downloads/european-portuguese-resources-k7q2.pdf`;
  const sent = await sendMail(email, 'Your free PDF: European Portuguese Resources',
    layout('Here is your free PDF', p('Obrigada for signing up! Here are my favourite podcasts, shows, apps and books for learning the Portuguese of Portugal.') + button(pdf, 'Download the PDF') + p('Boa sorte with your Portuguese!')),
    `Here is your free PDF: ${pdf}\n\nBeijinhos, Inês`);
  if (body.consent === true) await kitSubscribe(email, E.KIT_TAG_FREE_PDF);
  return sent ? json({ ok: true }) : json({ error: 'send_failed' }, 502);
};
