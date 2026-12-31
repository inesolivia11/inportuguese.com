// Upcoming 1-1 lessons (scheduled_lessons): Inês sets the date, time (Lisbon time), length and Meet link.
import { E } from './server';

export type Slot = { id: number; user_id: number; starts_at: number; duration_min: number; meet_url: string | null };
const TZ = 'Europe/Lisbon';

/** Lessons that haven't finished yet, soonest first. */
export async function upcoming(userId: number, limit = 20) {
  return (await E.DB.prepare('SELECT id, user_id, starts_at, duration_min, meet_url FROM scheduled_lessons WHERE user_id = ? AND starts_at + duration_min * 60 > unixepoch() ORDER BY starts_at LIMIT ?').bind(userId, limit).all<Slot>()).results;
}
export const nextLesson = async (userId: number) => (await upcoming(userId, 1))[0] ?? null;

/** Lisbon wall-clock time → unix seconds ("2026-10-30", "21:27"). Handles summer/winter time. */
export function lisbonToUnix(day: string, time: string) {
  const [y, m, d] = day.split('-').map(Number), [hh, mm] = time.split(':').map(Number);
  if (!y || !m || !d || Number.isNaN(hh) || Number.isNaN(mm)) return NaN;
  const guess = Date.UTC(y, m - 1, d, hh, mm) / 1000;
  // Lisbon is UTC+0 in winter, UTC+1 in summer: find the offset at that moment.
  const off = (t: number) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(t * 1000)).map((x) => [x.type, x.value])); return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute) / 1000 - t; };
  let t = guess - off(guess);
  t = guess - off(t);
  return t;
}
export const lisbonParts = (t: number) => {
  const d = new Date(t * 1000);
  const f = (o: Intl.DateTimeFormatOptions) => d.toLocaleString('en-GB', { timeZone: TZ, ...o });
  return {
    weekday: f({ weekday: 'long' }), wd: f({ weekday: 'short' }).toUpperCase(), day: f({ day: 'numeric' }), mon: f({ month: 'short' }).toUpperCase(),
    month: f({ month: 'long' }), time: f({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }),
    iso: d.toLocaleDateString('en-CA', { timeZone: TZ }),
  };
};
export const durationLabel = (m: number) => (m % 60 === 0 ? `${m / 60}h` : m > 60 ? `${Math.floor(m / 60)}h ${m % 60}` : `${m} min`);
export const platformOf = (url: string | null) => (!url ? '' : /meet\.google\./i.test(url) ? 'Google Meet' : /zoom\.us/i.test(url) ? 'Zoom' : /teams\.(microsoft|live)\./i.test(url) ? 'Teams' : 'video call');
/** Only links that are safe to put behind a button. */
export const cleanMeetUrl = (s: string) => { try { const u = new URL(s.trim()); return u.protocol === 'https:' ? u.toString().slice(0, 500) : null; } catch { return null; } };
