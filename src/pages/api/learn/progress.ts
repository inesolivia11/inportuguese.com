// Saves where a student is in a lesson (resume point) and marks lessons done / not done.
import type { APIRoute } from 'astro';
import { json, currentUser, sameOrigin } from '../../../lib/server';
import { courseOfLesson, hasCourseAccess, saveProgress } from '../../../lib/courses';

export const prerender = false;
export const POST: APIRoute = async ({ request }) => {
  if (!sameOrigin(request)) return json({ error: 'forbidden' }, 403);
  const user = await currentUser(request);
  if (!user) return json({ error: 'signed_out' }, 401);
  const b = (await request.json().catch(() => ({}))) as { lesson?: number; position?: number; complete?: boolean };
  const id = Number(b.lesson);
  const c = id ? await courseOfLesson(id) : null;
  if (!c || (!c.free_preview && !(await hasCourseAccess(user, c)))) return json({ error: 'no_access' }, 403);
  await saveProgress(user, id, Number(b.position) || 0, typeof b.complete === 'boolean' ? b.complete : undefined);
  return json({ ok: true });
};
