// Sends a 6-digit sign-in code. Always answers "ok" so it never reveals who has an account.
import type { APIRoute } from 'astro';
import { E, json, cleanEmail, EMAIL_RE, rateLimit, clientIp, sameOrigin, sixDigitCode, sha256, now } from '../../../lib/server';
import { sendMail, layout, p, button } from '../../../lib/mail';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  if (!sameOrigin(request)) return json({ error: 'forbidden' }, 403);
  const body = await request.json().catch(() => ({})) as Record<string, unknown>;
  const email = cleanEmail(body.email);
  if (!EMAIL_RE.test(email)) return json({ error: 'invalid_email' }, 400);
  if (!(await rateLimit(`code:${email}`, 5, 3600)) || !(await rateLimit(`code-ip:${clientIp(request)}`, 15, 3600))) return json({ error: 'too_many' }, 429);

  const user = await E.DB.prepare('SELECT id FROM users WHERE email = ?').bind(email).first<{ id: number }>();
  if (!user) {
    await sendMail(email, 'Signing in to in.portuguese',
      layout('No Student area for this email yet', p("Someone (hopefully you) tried to sign in with this email, but there are no purchases or lessons linked to it yet.") + p('If you bought with another email, try that one. Otherwise, your Student area is created automatically when you buy a pack.') + button(`${E.SITE_URL}/classroom/`, 'Browse the Classroom')),
      `There is no Student area for this email yet. If you bought with another email, try that one. Browse the Classroom: ${E.SITE_URL}/classroom/`);
    return json({ ok: true });
  }
  const code = sixDigitCode();
  await E.DB.batch([
    E.DB.prepare('DELETE FROM login_codes WHERE email = ?').bind(email),
    E.DB.prepare('INSERT INTO login_codes (email, code_hash, expires_at) VALUES (?, ?, ?)').bind(email, await sha256(`${email}:${code}`), now() + 600),
  ]);
  await sendMail(email, `${code} is your in.portuguese sign-in code`,
    layout('Your sign-in code', p('Use this code to sign in to your Student area. It works for 10 minutes.') +
      `<p style="margin:18px 0 22px;font-size:34px;letter-spacing:.3em;font-weight:700;color:#1A4734">${code}</p>` +
      p("If you didn't ask for this, you can ignore this email.")),
    `Your in.portuguese sign-in code is ${code}. It works for 10 minutes.`);
  return json({ ok: true });
};
