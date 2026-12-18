// Emails sent through Resend from mail.inportuguese.com
import { E } from './server';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

/** Simple branded layout: green header band, cream body, works in all mail apps */
export function layout(title: string, bodyHtml: string, footer = '') {
  return `<!doctype html><html><body style="margin:0;background:#FEF5CB;font-family:Inter,Arial,sans-serif;color:#1A4734">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FEF5CB;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#FFFDF2;border-radius:24px;overflow:hidden">
<tr><td style="background:#1A4734;padding:22px 28px;color:#F7E89C;font-size:20px;font-weight:600;letter-spacing:.02em">in.portuguese</td></tr>
<tr><td style="padding:32px 28px 8px"><h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;font-weight:600;color:#1A4734">${esc(title)}</h1>${bodyHtml}</td></tr>
<tr><td style="padding:8px 28px 28px;font-size:13px;color:#4A5F55">${footer || 'Beijinhos,<br>Inês'}</td></tr>
</table>
<p style="font-size:12px;color:#4A5F55;margin:16px 0 0">in.portuguese · <a href="${E.SITE_URL}" style="color:#4A5F55">${E.SITE_URL.replace(/^https?:\/\//, '')}</a></p>
</td></tr></table></body></html>`;
}

export async function sendMail(to: string, subject: string, html: string, text: string) {
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${E.RESEND_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from: E.MAIL_FROM, to: [to], reply_to: E.REPLY_TO, subject, html, text }),
  });
  if (!r.ok) console.error('resend error', r.status, await r.text());
  return r.ok;
}

export const p = (t: string) => `<p style="margin:0 0 14px;font-size:16px;line-height:1.55">${t}</p>`;
export const button = (href: string, label: string) =>
  `<p style="margin:22px 0"><a href="${href}" style="display:inline-block;background:#1A4734;color:#FFF6D6;text-decoration:none;font-weight:600;padding:14px 24px;border-radius:99px">${esc(label)}</a></p>`;
