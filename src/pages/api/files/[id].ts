// Private file download from R2. Allowed if the file belongs to a pack the student bought,
// was shared with them, or the user is Inês (admin).
import type { APIRoute } from 'astro';
import { E, currentUser, now } from '../../../lib/server';

export const prerender = false;

export const GET: APIRoute = async ({ request, params }) => {
  const user = await currentUser(request);
  const url = new URL(request.url);
  if (!user) return Response.redirect(new URL(`/sign-in/?next=${encodeURIComponent(url.pathname)}`, url), 303);
  // A download that can't start sends the student back to the page they were on, with a retry message.
  const back = () => {
    const ref = request.headers.get('referer');
    let path = '/student/purchases/';
    try { const r = new URL(ref ?? ''); if (r.origin === url.origin && r.pathname.startsWith('/student/')) path = r.pathname; } catch {}
    return Response.redirect(new URL(`${path}?failed=${encodeURIComponent(params.id ?? '')}`, url), 303);
  };
  const id = Number(params.id);
  const file = await E.DB.prepare('SELECT id, r2_key, name FROM files WHERE id = ?').bind(id).first<{ id: number; r2_key: string; name: string }>();
  if (!file) return back();

  let share: { id: number } | null = null;
  if (!user.is_admin) {
    const bought = await E.DB.prepare(
      'SELECT 1 FROM purchases p JOIN product_files pf ON pf.product_slug = p.product_slug WHERE p.user_id = ? AND pf.file_id = ? LIMIT 1'
    ).bind(user.id, id).first();
    share = await E.DB.prepare('SELECT id FROM shares WHERE user_id = ? AND file_id = ? LIMIT 1').bind(user.id, id).first<{ id: number }>();
    // Lesson videos and materials: open to students of the course (free-preview lessons to anyone signed in).
    let lesson = false;
    if (!bought && !share) {
      const l = await E.DB.prepare(
        `SELECT c.product_slug, l.free_preview FROM lessons l JOIN modules m ON m.id = l.module_id JOIN courses c ON c.id = m.course_id
         WHERE c.published = 1 AND (l.video_file_id = ?1 OR l.id IN (SELECT lesson_id FROM lesson_files WHERE file_id = ?1))
         UNION ALL SELECT c.product_slug, 0 FROM course_files cf JOIN courses c ON c.id = cf.course_id WHERE c.published = 1 AND cf.file_id = ?1
         ORDER BY 2 DESC LIMIT 1`
      ).bind(id).first<{ product_slug: string | null; free_preview: number }>();
      if (l) lesson = !!l.free_preview || (!!l.product_slug && !!(await E.DB.prepare('SELECT 1 FROM purchases WHERE user_id = ? AND product_slug = ? LIMIT 1').bind(user.id, l.product_slug).first()));
    }
    // 1-1 lessons: the student the lesson belongs to can open its materials, homework and their own hand-ins.
    let mine = false;
    if (!bought && !share && !lesson) {
      mine = !!(await E.DB.prepare(
        `SELECT 1 FROM private_lesson_files plf JOIN private_lessons l ON l.id = plf.lesson_id WHERE plf.file_id = ?1 AND l.user_id = ?2
         UNION ALL SELECT 1 FROM homework_submissions h JOIN private_lessons l ON l.id = h.lesson_id WHERE h.file_id = ?1 AND l.user_id = ?2 LIMIT 1`
      ).bind(id, user.id).first());
      if (mine) await E.DB.prepare('UPDATE private_lesson_files SET opened_at = COALESCE(opened_at, unixepoch()) WHERE file_id = ? AND lesson_id IN (SELECT id FROM private_lessons WHERE user_id = ?)').bind(id, user.id).run();
    }
    if (!bought && !share && !lesson && !mine) return back();
  }
  // Range requests let the in-page video and audio players seek without downloading the whole file.
  const inline = url.searchParams.has('view');
  const m = inline ? /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range') ?? '') : null;
  if (m) {
    const head = await E.FILES.head(file.r2_key);
    if (!head) return back();
    const total = head.size;
    let start = m[1] ? Number(m[1]) : Math.max(0, total - Number(m[2]));
    let end = m[1] && m[2] ? Math.min(Number(m[2]), total - 1) : total - 1;
    if (start >= total || start > end) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${total}` } });
    const part = await E.FILES.get(file.r2_key, { range: { offset: start, length: end - start + 1 } });
    if (!part) return back();
    const h = new Headers();
    head.writeHttpMetadata(h);
    h.set('content-range', `bytes ${start}-${end}/${total}`);
    h.set('content-length', String(end - start + 1));
    h.set('accept-ranges', 'bytes');
    h.set('cache-control', 'private, no-store');
    return new Response(part.body, { status: 206, headers: h });
  }
  const obj = await E.FILES.get(file.r2_key);
  if (!obj) return back();
  if (share) await E.DB.prepare('UPDATE shares SET downloaded_at = COALESCE(downloaded_at, ?) WHERE id = ?').bind(now(), share.id).run();

  const headers = new Headers();
  obj.writeHttpMetadata(headers);
  headers.set('content-disposition', `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(file.name)}`);
  headers.set('cache-control', 'private, no-store');
  headers.set('accept-ranges', 'bytes');
  headers.set('content-length', String(obj.size));
  return new Response(obj.body, { headers });
};
