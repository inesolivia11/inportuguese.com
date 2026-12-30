// Sends a 6-digit sign-in code. Always answers "ok" so it never reveals who has an account.
import type { APIRoute } from 'astro';
import { E, json, cleanEmail, EMAIL_RE, rateLimit, clientIp, sameOrigin, sixDigitCode, sha256, now } from '../../../lib/server';
import { sendMail, layout, p, small, button, codeBox } from '../../../lib/mail';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  if (!sameOrigin(request)) return json({ error: 'forbidden' }, 403);
  const body = await request.json().catch(() => ({})) as Record<string, unknown>;
  const email = cleanEmail(body.email);
  const nx = String(body.next ?? ''); const next = nx.startsWith('/') && !nx.startsWith('//') ? nx.slice(0, 200) : '';
  if (!EMAIL_RE.test(email)) return json({ error: 'invalid_email' }, 400);
  if (!(await rateLimit(`code:${email}`, 5, 3600)) || !(await rateLimit(`code-ip:${clientIp(request)}`, 15, 3600))) return json({ error: 'too_many' }, 429);

  const user = await E.DB.prepare('SELECT id FROM users WHERE email = ?').bind(email).first<{ id: number }>();
  if (!user) {
    await sendMail(email, 'Signing in to in.portuguese',
      layout({ label: 'Sign in', title: 'No Student area yet', intro: 'Someone (hopefully you) tried to sign in with this email, but no purchases or lessons are linked to it yet.',
        body: p('If you bought with another email, sign in with that one. Otherwise, your Student area opens with your first purchase or lesson.') + button(`${E.SITE_URL}/classroom/`, 'Browse the Classroom') + small("Didn't try to sign in? You can ignore this email.") }),
      `There is no Student area for this email yet. If you bought with another email, try that one. Browse the Classroom: ${E.SITE_URL}/classroom/`);
    return json({ ok: true });
  }
  const code = sixDigitCode();
  await E.DB.batch([
    E.DB.prepare('DELETE FROM login_codes WHERE email = ?').bind(email),
    E.DB.prepare('INSERT INTO login_codes (email, code_hash, expires_at) VALUES (?, ?, ?)').bind(email, await sha256(`${email}:${code}`), now() + 600),
  ]);
  await sendMail(email, `${code} is your in.portuguese sign-in code`,
    layout({ label: 'Sign in', title: 'Your sign-in code', intro: 'Tap the button to sign in, or type this code on the sign-in page. It works once, for 10 minutes.',
      body: codeBox(code) + button(`${E.SITE_URL}/sign-in/?email=${encodeURIComponent(email)}&code=${code}${next ? `&next=${encodeURIComponent(next)}` : ''}`, 'Sign me in') + small("Didn't ask to sign in? You can ignore this email. Nobody can sign in without the code."), signoff: false }),
    `Your in.portuguese sign-in code is ${code}. It works for 10 minutes. Or sign in with one tap: ${E.SITE_URL}/sign-in/?email=${encodeURIComponent(email)}&code=${code}`);
  return json({ ok: true });
};
