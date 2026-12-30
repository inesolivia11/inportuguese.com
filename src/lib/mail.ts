// Emails sent through Resend from mail.inportuguese.com
import { E } from './server';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

const HEAD = `'Unbounded',Verdana,Arial,sans-serif`;
const BODY = `'acumin-pro',Inter,'Helvetica Neue',Arial,sans-serif`;

/**
 * "A1 Faixa" layout from Inês's email designs: green band with the logo, a small yellow label,
 * the headline and the intro; then the content on a paper card; links and © under the card.
 * Built with tables and inline styles so it looks the same in Gmail, Outlook and Apple Mail.
 */
// Gmail and Outlook ignore web fonts, so the headlines, the signature and the code digits are
// pictures drawn in Unbounded (public/img/email). The words stay as alt text if pictures are off.
const TITLES: Record<string, number> = { 'a-new-file-from-ines': 366, 'new-review': 212, 'no-student-area-yet': 371, 'your-free-pdf-is-here': 377, 'your-pack-is-ready': 334, 'your-sign-in-code': 316, 'your-lesson-page-is-ready': 473, 'ines-replied': 213, 'homework-handed-in': 388, 'a-new-question': 282, 'a-new-post': 202, 'a-new-reply': 215 };
const LABELS: Record<string, number> = { 'reviews': 62, 'courses': 65, 'free-pdf': 66, 'group-classes': 114, 'order-confirmed': 132, 'shared-with-me': 119, 'sign-in': 54, 'student-area': 104, 'lessons': 64, 'community': 85 };
const BUTTONS: Record<string, number> = { 'browse-the-classroom': 208, 'download-the-pdf': 182, 'go-to-my-student-area': 206, 'open-my-student-area': 206, 'open-my-files': 150, 'see-lessons-and-prices': 211, 'review-and-approve': 193, 'sign-me-in': 130, 'open-my-lesson': 165, 'open-the-lesson': 167, 'open-the-post': 153, 'see-the-page': 146 };
const slug = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function layout(o: { label: string; title: string; intro: string; body: string; signoff?: boolean }) {
  const site = E.SITE_URL;
  const sign = o.signoff === false ? '' : `<p style="margin:26px 0 0;font-size:15px;line-height:1.5">Até já,<br><img src="${site}/img/email/sig-ines.png" width="49" height="24" alt="Inês" style="display:block;border:0;margin-top:6px;font-family:${HEAD};font-size:17px;color:#1A4734"></p>`;
  const tw = TITLES[slug(o.title)];
  const title = tw
    ? `<h1 style="margin:0;font-size:27px;line-height:1.15;color:#F7E89C"><img src="${site}/img/email/t-${slug(o.title)}.png" width="${tw}" height="31" alt="${esc(o.title)}" style="display:block;border:0;max-width:100%;height:auto;font-family:${HEAD};font-weight:300;font-size:27px;text-transform:uppercase;color:#F7E89C"></h1>`
    : `<h1 style="margin:0;font-family:${HEAD};font-weight:300;font-size:27px;line-height:1.15;text-transform:uppercase;color:#F7E89C">${esc(o.title)}</h1>`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&family=Unbounded:wght@300&display=swap" rel="stylesheet"><title>${esc(o.title)}</title></head>
<body style="margin:0;padding:0;background:#FEF5CB;font-family:${BODY};color:#1A4734">
<div style="display:none;max-height:0;overflow:hidden">${o.intro.replace(/<[^>]+>/g, '')}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FEF5CB"><tr><td align="center" style="padding:28px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">
<tr><td style="background:#1A4734;border-radius:24px 24px 0 0;padding:30px 34px 32px">
<a href="${site}" style="text-decoration:none"><img src="${site}/img/email-logo.png" width="120" height="24" alt="in.portuguese" style="display:block;border:0"></a>
${LABELS[slug(o.label)] ? `<p style="margin:30px 0 10px;line-height:14px"><img src="${site}/img/email/l-${slug(o.label)}.png" width="${LABELS[slug(o.label)]}" height="14" alt="${esc(o.label)}" style="display:block;border:0;font-size:11px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:#F7E89C"></p>` : `<p style="margin:30px 0 8px;font-size:11px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:#F7E89C">${esc(o.label)}</p>`}
${title}
<p style="margin:14px 0 0;font-size:15px;line-height:1.55;color:#FFFDF2">${o.intro}</p>
</td></tr>
<tr><td style="background:#FFFDF2;border-radius:0 0 24px 24px;padding:30px 34px 34px;font-size:15px;line-height:1.55">${o.body}${sign}</td></tr>
<tr><td style="padding:22px 34px 0;font-size:12px;line-height:1.6;color:#4A5F55">
<a href="https://www.instagram.com/in.portuguese/" style="color:#1A4734;font-weight:600;text-decoration:none">Instagram</a> &nbsp;·&nbsp; <a href="https://www.tiktok.com/@in.portuguese" style="color:#1A4734;font-weight:600;text-decoration:none">TikTok</a> &nbsp;·&nbsp; <a href="https://www.youtube.com/@in.portuguese" style="color:#1A4734;font-weight:600;text-decoration:none">YouTube</a><br>
European Portuguese, the way it's spoken in Portugal.<br>© ${new Date().getFullYear()} Inês Olivia · <a href="${site}" style="color:#4A5F55">inportuguese.com</a>
</td></tr></table></td></tr></table></body></html>`;
}

export async function sendMail(to: string, subject: string, html: string, text: string, replyTo?: string) {
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${E.RESEND_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from: E.MAIL_FROM, to: [to], reply_to: replyTo || E.REPLY_TO, subject, html, text }),
  });
  if (!r.ok) console.error('resend error', r.status, await r.text());
  return r.ok;
}

export const p = (t: string) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.55">${t}</p>`;
export const small = (t: string) => `<p style="margin:0 0 12px;font-size:13px;line-height:1.55;color:#4A5F55">${t}</p>`;
/** Grey-bordered item box (a pack, a file) */
export const item = (title: string, sub: string) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 18px;border:1px solid #D9DCD8;border-radius:14px"><tr><td style="padding:14px 18px"><p style="margin:0;font-size:15px;font-weight:600">${esc(title)}</p><p style="margin:2px 0 0;font-size:13px;color:#4A5F55">${esc(sub)}</p></td></tr></table>`;
/** The sign-in code, large, on a yellow tile */
export const codeBox = (code: string) => {
  const site = E.SITE_URL;
  const digits = [...code].map((d) => /\d/.test(d) ? `<img src="${site}/img/email/d${d}.png" width="30" height="40" alt="${d}" style="display:inline-block;border:0;vertical-align:middle;font-family:${HEAD};font-size:30px;color:#1A4734">` : '').join('');
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 10px"><tr><td style="background:#FEF5CB;border-radius:16px;padding:14px 22px;border:1px solid #F2E3A0">${digits}</td></tr></table>`
    + `<p style="margin:0 0 20px;font-size:13px;color:#4A5F55">To copy it: <span style="font-weight:700;letter-spacing:.12em;color:#1A4734">${code}</span></p>`;
};
export const button = (href: string, label: string) => BUTTONS[slug(label)]
  ? `<p style="margin:6px 0 22px"><a href="${href}" style="display:inline-block;text-decoration:none;border-radius:99px;background:#1A4734"><img src="${E.SITE_URL}/img/email/b-${slug(label)}.png" width="${BUTTONS[slug(label)]}" height="46" alt="${esc(label)} &rarr;" style="display:block;border:0;border-radius:99px;font-weight:600;font-size:14px;color:#F7E89C;background:#1A4734;line-height:46px;text-align:center"></a></p>`
  : `<p style="margin:6px 0 22px"><a href="${href}" style="display:inline-block;background:#1A4734;color:#F7E89C;text-decoration:none;font-weight:600;font-size:14px;padding:13px 22px;border-radius:99px">${esc(label)} &rarr;</a></p>`;
