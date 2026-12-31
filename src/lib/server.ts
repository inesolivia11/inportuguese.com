// Shared server helpers (run on Cloudflare Workers only).
import { env } from 'cloudflare:workers';

export type Env = {
  DB: D1Database; FILES: R2Bucket;
  SITE_URL: string; MAIL_FROM: string; REPLY_TO: string;
  KIT_API_KEY: string; RESEND_API_KEY: string; SESSION_SECRET: string;
  KIT_TAG_FREE_PDF: string; KIT_TAG_WAITLIST: string; KIT_TAG_COURSES: string;
  STRIPE_SECRET_KEY?: string; STRIPE_WEBHOOK_SECRET?: string; STRIPE_TOS?: string;
};
export const E = env as unknown as Env;

export const json = (data: unknown, status = 200) => Response.json(data, { status });
export const now = () => Math.floor(Date.now() / 1000);
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const cleanEmail = (v: unknown) => (typeof v === 'string' ? v.trim().toLowerCase().slice(0, 254) : '');

export async function sha256(text: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${E.SESSION_SECRET}:${text}`));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
export function randomToken(bytes = 32) {
  const a = crypto.getRandomValues(new Uint8Array(bytes));
  return btoa(String.fromCharCode(...a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function sixDigitCode() {
  const n = crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000;
  return String(n).padStart(6, '0');
}

/** true if the bucket is still under its limit (and records this event) */
export async function rateLimit(bucket: string, max: number, windowSec: number) {
  const since = now() - windowSec;
  const row = await E.DB.prepare('SELECT COUNT(*) AS n FROM rate_events WHERE bucket = ? AND created_at > ?').bind(bucket, since).first<{ n: number }>();
  if ((row?.n ?? 0) >= max) return false;
  await E.DB.batch([
    E.DB.prepare('INSERT INTO rate_events (bucket) VALUES (?)').bind(bucket),
    E.DB.prepare('DELETE FROM rate_events WHERE created_at < ?').bind(now() - 86400),
  ]);
  return true;
}
export const clientIp = (req: Request) => req.headers.get('cf-connecting-ip') ?? 'unknown';

// ---------- sessions ----------
export const SESSION_COOKIE = '__Host-ip_session';
const SESSION_DAYS = 30;

export type User = { id: number; email: string; name: string | null; is_admin: number; avatar_key?: string | null };

export async function createSession(userId: number) {
  const token = randomToken();
  await E.DB.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)')
    .bind(await sha256(token), userId, now() + SESSION_DAYS * 86400).run();
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}`;
}
export function readCookie(req: Request, name: string) {
  const c = req.headers.get('cookie') ?? '';
  for (const part of c.split(';')) { const [k, ...v] = part.trim().split('='); if (k === name) return v.join('='); }
  return null;
}
export async function currentUser(req: Request): Promise<User | null> {
  const token = readCookie(req, SESSION_COOKIE);
  if (!token) return null;
  return await E.DB.prepare(
    'SELECT u.id, u.email, u.name, u.is_admin, u.avatar_key FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?'
  ).bind(await sha256(token), now()).first<User>();
}
export async function endSession(req: Request) {
  const token = readCookie(req, SESSION_COOKIE);
  if (token) await E.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256(token)).run();
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
}

/** reject cross-site form posts */
export function sameOrigin(req: Request) {
  const o = req.headers.get('origin');
  return !o || o === new URL(req.url).origin;
}

/** Inês can look at a student's Home or Lessons page exactly as they see it: ?as=<student id> (admins only, read-only pages). */
export async function viewerOrPreview(req: Request): Promise<{ user: User | null; preview: boolean }> {
  const me = await currentUser(req);
  const as = Number(new URL(req.url).searchParams.get('as'));
  if (!me?.is_admin || !Number.isInteger(as) || as <= 0) return { user: me, preview: false };
  const u = await E.DB.prepare('SELECT id, email, name, is_admin, avatar_key FROM users WHERE id = ? AND is_admin = 0').bind(as).first<User>();
  return u ? { user: u, preview: true } : { user: me, preview: false };
}
