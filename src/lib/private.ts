// 1-1 lessons for Inês's private students: helpers shared by the student pages, the admin pages and the APIs.
import { E, type User } from './server';
import { layout, button, p, sendMail } from './mail';

export type PLesson = { id: number; user_id: number; lesson_date: number; title: string; summary: string | null; homework_due: number | null; created_at: number };
export type PFile = { id: number; name: string; kind: string; size: number; role: 'material' | 'homework'; opened_at: number | null };
export type Hand = { id: number; file_id: number; name: string; kind: string; size: number; created_at: number; seen_at: number | null };
export type Msg = { id: number; user_id: number; body: string; created_at: number; is_admin: number; name: string | null };

export const HAND_MAX = 10 * 1024 * 1024, HAND_FILES = 5;
export const HAND_TYPES = /\.(pdf|docx?|odt|rtf|txt|pages|jpe?g|png|heic|m4a|mp3)$/i;

export async function getLesson(id: number) {
  return E.DB.prepare('SELECT id, user_id, lesson_date, title, summary, homework_due, created_at FROM private_lessons WHERE id = ?').bind(id).first<PLesson>();
}
export async function lessonFiles(id: number) {
  return (await E.DB.prepare(
    'SELECT f.id, f.name, f.kind, f.size, plf.role, plf.opened_at FROM private_lesson_files plf JOIN files f ON f.id = plf.file_id WHERE plf.lesson_id = ? ORDER BY plf.role, plf.position'
  ).bind(id).all<PFile>()).results;
}
export async function handIns(id: number) {
  return (await E.DB.prepare(
    'SELECT h.id, h.file_id, f.name, f.kind, f.size, h.created_at, h.seen_at FROM homework_submissions h JOIN files f ON f.id = h.file_id WHERE h.lesson_id = ? ORDER BY h.created_at'
  ).bind(id).all<Hand>()).results;
}
export async function messages(id: number) {
  return (await E.DB.prepare(
    'SELECT m.id, m.user_id, m.body, m.created_at, u.is_admin, u.name FROM private_lesson_messages m JOIN users u ON u.id = m.user_id WHERE m.lesson_id = ? ORDER BY m.created_at'
  ).bind(id).all<Msg>()).results;
}
/** All of a student's 1-1 lessons with the counts shown on cards. */
export async function myLessons(userId: number) {
  return (await E.DB.prepare(
    `SELECT l.id, l.lesson_date, l.title, l.summary, l.homework_due,
       (SELECT COUNT(*) FROM private_lesson_files f WHERE f.lesson_id = l.id AND f.role = 'material') AS materials,
       (SELECT COUNT(*) FROM private_lesson_files f WHERE f.lesson_id = l.id AND f.role = 'homework') AS homework,
       (SELECT COUNT(*) FROM homework_submissions h WHERE h.lesson_id = l.id) AS handed,
       (SELECT COUNT(*) FROM private_lesson_messages m WHERE m.lesson_id = l.id) AS msgs,
       (SELECT COUNT(*) FROM private_lesson_messages m JOIN users u ON u.id = m.user_id WHERE m.lesson_id = l.id AND u.is_admin = 1 AND m.seen_at IS NULL) AS unread
     FROM private_lessons l WHERE l.user_id = ? ORDER BY l.lesson_date DESC, l.id DESC`
  ).bind(userId).all<{ id: number; lesson_date: number; title: string; summary: string | null; homework_due: number | null; materials: number; homework: number; handed: number; msgs: number; unread: number }>()).results;
}
export async function countLessons(userId: number) {
  return (await E.DB.prepare('SELECT COUNT(*) AS n FROM private_lessons WHERE user_id = ?').bind(userId).first<{ n: number }>())?.n ?? 0;
}
/** Can this user open this lesson? The student it belongs to, or Inês. */
export const canSee = (u: User, l: PLesson) => !!u.is_admin || l.user_id === u.id;

export const dayParts = (t: number) => {
  const d = new Date(t * 1000);
  return {
    dow: d.toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'Europe/Lisbon' }),
    day: d.toLocaleDateString('en-GB', { day: 'numeric', timeZone: 'Europe/Lisbon' }),
    mon: d.toLocaleDateString('en-GB', { month: 'short', timeZone: 'Europe/Lisbon' }),
    long: d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Lisbon' }),
    short: d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Europe/Lisbon' }),
  };
};
/** "2026-10-16" in Lisbon time, for date inputs. */
export const isoDay = (t: number | null) => (t ? new Date(t * 1000).toLocaleDateString('en-CA', { timeZone: 'Europe/Lisbon' }) : '');
/** A date input value → noon that day in Lisbon (safe from time-zone edges). */
export const fromDay = (v: string) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? Math.floor(Date.parse(`${v}T12:00:00Z`) / 1000) : null);

const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

export async function mailStudentLesson(email: string, l: PLesson) {
  const url = `${E.SITE_URL}/sign-in/?next=/student/lessons/${l.id}/`;
  return sendMail(email, `Your lesson page: ${l.title}`,
    layout({ label: 'Lessons', title: 'Your lesson page is ready', intro: `The notes from our lesson on ${dayParts(l.lesson_date).long} are in your Student area.`,
      body: p(`<b>${esc(l.title)}</b>${l.homework_due ? `<br>Homework due ${dayParts(l.homework_due).short}.` : ''}`) + button(url, 'Open my lesson') }),
    `The notes from our lesson "${l.title}" are in your Student area: ${url}`);
}
export async function mailInes(subject: string, title: string, intro: string, lessonAdminUrl: string) {
  return sendMail(E.REPLY_TO, subject,
    layout({ label: 'Lessons', title, intro: esc(intro), body: button(lessonAdminUrl, 'Open the lesson'), signoff: false }),
    `${intro}\nOpen it: ${lessonAdminUrl}`);
}
export async function mailStudentReply(email: string, l: PLesson) {
  const url = `${E.SITE_URL}/sign-in/?next=/student/lessons/${l.id}/%23questions`;
  return sendMail(email, `Inês replied: ${l.title}`,
    layout({ label: 'Lessons', title: 'Inês replied', intro: `I answered your question on "${esc(l.title)}".`, body: button(url, 'Open my lesson') }),
    `Inês answered your question on "${l.title}": ${url}`);
}

/** Tiny formatting for Inês's texts: paragraphs, "- " lists, **bold**, *italic*. Escapes everything else. */
const escMd = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const inl = (p: string) => p.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<i>$2</i>');
export const md = (t: string) => escMd(t).split(/\n{2,}/).map((p) => {
  const lines = p.split('\n');
  if (lines.every((x) => /^\s*[-•]\s+/.test(x))) return `<ul>${lines.map((x) => `<li>${inl(x.replace(/^\s*[-•]\s+/, ''))}</li>`).join('')}</ul>`;
  return `<p>${inl(p).replace(/\n/g, '<br>')}</p>`;
}).join('');
