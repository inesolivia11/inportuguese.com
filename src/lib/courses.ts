// Part 2: courses → modules → lessons, with each student's progress.
// Access: a student who bought the course's product (or Inês) can open every lesson; free-preview lessons are open to anyone signed in.
import { E, now, type User } from './server';

export type Course = { id: number; slug: string; title: string; level: string | null; blurb: string | null; cover_image: string | null; product_slug: string | null; published: number };
export type Lesson = { id: number; module_id: number; slug: string; title: string; summary: string | null; body: string | null; video_file_id: number | null; duration_sec: number | null; free_preview: number; position: number };
export type Module = { id: number; title: string; position: number; lessons: (Lesson & { done: boolean })[] };
export type CourseView = Course & { modules: Module[]; total: number; done: number; pct: number; next: (Lesson & { done: boolean }) | null; access: boolean };

export async function hasCourseAccess(user: User | null, c: Course) {
  if (!user) return false;
  if (user.is_admin) return true;
  if (!c.published || !c.product_slug) return false;
  return !!(await E.DB.prepare('SELECT 1 FROM purchases WHERE user_id = ? AND product_slug = ? LIMIT 1').bind(user.id, c.product_slug).first());
}

export async function getCourse(slug: string) {
  return E.DB.prepare('SELECT id, slug, title, level, blurb, cover_image, product_slug, published FROM courses WHERE slug = ?').bind(slug).first<Course>();
}

/** The course with its outline and this student's progress through it. */
export async function courseView(c: Course, user: User | null): Promise<CourseView> {
  const mods = (await E.DB.prepare('SELECT id, title, position FROM modules WHERE course_id = ? ORDER BY position, id').bind(c.id).all<Omit<Module, 'lessons'>>()).results;
  const lessons = (await E.DB.prepare(
    `SELECT l.id, l.module_id, l.slug, l.title, l.summary, l.body, l.video_file_id, l.duration_sec, l.free_preview, l.position
     FROM lessons l JOIN modules m ON m.id = l.module_id WHERE m.course_id = ? ORDER BY m.position, m.id, l.position, l.id`
  ).bind(c.id).all<Lesson>()).results;
  const done = new Set<number>();
  if (user) {
    const rows = (await E.DB.prepare(
      `SELECT p.lesson_id FROM lesson_progress p JOIN lessons l ON l.id = p.lesson_id JOIN modules m ON m.id = l.module_id
       WHERE p.user_id = ? AND m.course_id = ? AND p.completed_at IS NOT NULL`
    ).bind(user.id, c.id).all<{ lesson_id: number }>()).results;
    rows.forEach((r) => done.add(r.lesson_id));
  }
  const modules: Module[] = mods.map((m) => ({ ...m, lessons: lessons.filter((l) => l.module_id === m.id).map((l) => ({ ...l, done: done.has(l.id) })) }));
  const flat = modules.flatMap((m) => m.lessons);
  const total = flat.length, n = flat.filter((l) => l.done).length;
  return { ...c, modules, total, done: n, pct: total ? Math.round((n / total) * 100) : 0, next: flat.find((l) => !l.done) ?? flat[0] ?? null, access: await hasCourseAccess(user, c) };
}

/** Courses this student can open (all of them for Inês). */
export async function myCourses(user: User) {
  const all = (await E.DB.prepare(
    `SELECT id, slug, title, level, blurb, cover_image, product_slug, published FROM courses
     WHERE ${user.is_admin ? '1' : 'published = 1 AND product_slug IN (SELECT product_slug FROM purchases WHERE user_id = ?)'} ORDER BY position, id`
  ).bind(...(user.is_admin ? [] : [user.id])).all<Course>()).results;
  return Promise.all(all.map((c) => courseView(c, user)));
}

/** The lesson the student touched last, to resume from the dashboard. */
export async function lastLesson(user: User) {
  return E.DB.prepare(
    `SELECT c.slug AS course, c.title AS course_title, l.slug, l.title, p.position_sec, l.duration_sec FROM lesson_progress p
     JOIN lessons l ON l.id = p.lesson_id JOIN modules m ON m.id = l.module_id JOIN courses c ON c.id = m.course_id
     WHERE p.user_id = ? ORDER BY p.updated_at DESC LIMIT 1`
  ).bind(user.id).first<{ course: string; course_title: string; slug: string; title: string; position_sec: number; duration_sec: number | null }>();
}

export async function saveProgress(user: User, lessonId: number, positionSec: number, complete?: boolean) {
  const t = now();
  await E.DB.prepare(
    `INSERT INTO lesson_progress (user_id, lesson_id, position_sec, completed_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?5)
     ON CONFLICT (user_id, lesson_id) DO UPDATE SET position_sec = ?3, updated_at = ?5,
       completed_at = CASE WHEN ?6 = 1 THEN COALESCE(completed_at, ?5) WHEN ?6 = 0 THEN NULL ELSE completed_at END`
  ).bind(user.id, lessonId, Math.max(0, Math.floor(positionSec)), complete ? t : null, t, complete === undefined ? -1 : complete ? 1 : 0).run();
}

/** Course a lesson belongs to, for access checks. */
export async function courseOfLesson(lessonId: number) {
  return E.DB.prepare(
    `SELECT c.id, c.slug, c.title, c.level, c.blurb, c.cover_image, c.product_slug, c.published, l.free_preview FROM lessons l
     JOIN modules m ON m.id = l.module_id JOIN courses c ON c.id = m.course_id WHERE l.id = ?`
  ).bind(lessonId).first<Course & { free_preview: number }>();
}

export const fmtDur = (s: number | null) => (s ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : '');
