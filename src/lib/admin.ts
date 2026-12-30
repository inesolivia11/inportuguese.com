// Helpers for Inês's dashboard (admin pages are in Portuguese, like her designs).
import { E, currentUser, sameOrigin, type User } from './server';
import { sendMail, layout, p, small, item, button } from './mail';

export async function requireAdmin(request: Request): Promise<User | null> {
  const u = await currentUser(request);
  return u && u.is_admin ? u : null;
}
/** For admin form posts: must be the same site and an admin */
export async function adminPost(request: Request) {
  if (request.method !== 'POST' || !sameOrigin(request)) return null;
  return requireAdmin(request);
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const ptDate = (t?: number | null, year = true) => {
  if (!t) return '';
  const d = new Date(t * 1000);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}${year ? ` ${d.getUTCFullYear()}` : ''}`;
};

export function kindOf(name: string) {
  const ext = (name.split('.').pop() ?? '').toLowerCase();
  if (ext === 'pdf') return 'pdf';
  if (['mp3', 'm4a', 'wav', 'aac', 'ogg'].includes(ext)) return 'audio';
  if (['mp4', 'mov', 'webm', 'm4v'].includes(ext)) return 'video';
  if (['zip', 'rar', '7z'].includes(ext)) return 'zip';
  if (['jpg', 'jpeg', 'png', 'webp', 'gif', 'heic'].includes(ext)) return 'image';
  return 'doc';
}
export const slugify = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);

export const COUNTRIES = ['Australia', 'Austria', 'Belgium', 'Brazil', 'Canada', 'Czech Republic', 'Denmark', 'Finland', 'France', 'Germany', 'Greece', 'Hungary', 'Ireland', 'Italy', 'Netherlands', 'Norway', 'Poland', 'Portugal', 'Romania', 'Slovakia', 'Spain', 'Sweden', 'Switzerland', 'Ukraine', 'United Kingdom', 'United States', 'Other'];

export async function sendWelcome(email: string, name: string | null) {
  const first = (name ?? '').trim().split(/\s+/)[0];
  const ok = await sendMail(email, 'Your in.portuguese Student area is ready',
    layout({ label: 'Student area', title: first ? `Olá, ${first}!` : 'Olá!', intro: "I've opened your Student area. It's where you'll find the files I share with you and any packs you buy.",
      body: p("Sign in with this email address and I'll send you a one-time code, no password needed.") + button(`${E.SITE_URL}/sign-in/`, 'Open my Student area') + small('Questions? Just reply to this email.') }),
    `I've opened your in.portuguese Student area. Sign in with this email: ${E.SITE_URL}/sign-in/`);
  if (ok) await E.DB.prepare('UPDATE users SET welcome_sent_at = unixepoch() WHERE email = ?').bind(email).run();
  return ok;
}

export async function sendShared(email: string, fileName: string, note: string | null) {
  return sendMail(email, 'Inês shared a file with you',
    layout({ label: 'Shared with me', title: 'A new file from Inês', intro: "I've shared a file with you in your Student area.",
      body: item(fileName, 'Ready to download') + (note ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 18px"><tr><td style="border-left:3px solid #6D874B;background:#FEF5CB;border-radius:0 12px 12px 0;padding:12px 16px;font-size:14px;line-height:1.55">${note.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!))}</td></tr></table>` : '')
        + button(`${E.SITE_URL}/sign-in/?next=/student/library/%23shared`, 'Open my files') }),
    `Inês shared "${fileName}" with you. ${note ?? ''}\nOpen it: ${E.SITE_URL}/sign-in/?next=/student/library/%23shared`);
}
