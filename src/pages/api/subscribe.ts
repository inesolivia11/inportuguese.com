// Free PDF and group waiting list sign-ups.
// The free PDF is always emailed. The person goes into Kit only if they ticked the consent box
// (free PDF form) or asked to join the waiting list.
import type { APIRoute } from 'astro';
import { E, json, cleanEmail, EMAIL_RE, rateLimit, clientIp, sameOrigin } from '../../lib/server';
import { kitSubscribe } from '../../lib/kit';
import { sendMail, layout, p, button } from '../../lib/mail';
import { getContent } from '../../lib/content';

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
      layout({ label: 'Group classes', title: "You're on the waiting list", intro: `Obrigada! I've added you to the waiting list for <b style="color:#F7E89C">${level || 'group'}</b> classes.`,
        body: p("As soon as three students of your level are ready, I'll email you to open the group.") + button(`${E.SITE_URL}/lessons/`, 'See lessons and prices') }),
      `You're on the waiting list for ${level || 'group'} classes. I'll email you when your group opens. Beijinhos, Inês`);
    return json({ ok: true });
  }

  if (body.tag === 'courses-waitlist') {
    const course = ['beginner', 'intermediate', 'advanced'].includes(String(body.course)) ? String(body.course) : '';
    await kitSubscribe(email, E.KIT_TAG_COURSES, course ? { course } : {});
    await sendMail(email, "You'll hear first when the courses open",
      layout({ label: 'Courses', title: "You're on the list", intro: `Obrigada! I'll email you as soon as the ${course ? `<b style="color:#F7E89C">${course}</b> ` : ''}course opens.`,
        body: p('Until then, the packs in the Classroom are a great place to start.') + button(`${E.SITE_URL}/classroom/`, 'Browse the Classroom') }),
      `I'll email you as soon as the ${course || ''} course opens. Até já, Inês`);
    return json({ ok: true });
  }

  const pdfPath = (await getContent(['free.pdf']))['free.pdf'];
  const pdf = `${E.SITE_URL}${pdfPath}`;
  const sent = await sendMail(email, 'Your free PDF: European Portuguese Resources',
    layout({ label: 'Free PDF', title: 'Your free PDF is here', intro: 'Obrigada for signing up! Here are my favourite podcasts, shows, apps and books for learning the Portuguese of Portugal.',
      body: button(pdf, 'Download the PDF') + p('Boa sorte with your Portuguese!') }),
    `Here is your free PDF: ${pdf}\n\nBeijinhos, Inês`);
  if (body.consent === true) await kitSubscribe(email, E.KIT_TAG_FREE_PDF);
  return sent ? json({ ok: true }) : json({ error: 'send_failed' }, 502);
};
