// Community actions. Students post, reply and like in the communities they belong to (course or 1-1);
// authors can delete their own; Inês can pin and hide.
import type { APIRoute } from 'astro';
import { E, json, currentUser, sameOrigin, rateLimit } from '../../lib/server';
import { sendMail, layout, button, p } from '../../lib/mail';
import { TOPICS, SPACES, spacesFor, isSpace } from '../../lib/community';

export const prerender = false;
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
export const POST: APIRoute = async ({ request }) => {
  if (!sameOrigin(request)) return json({ error: 'forbidden' }, 403);
  const user = await currentUser(request);
  if (!user) return json({ error: 'signed_out' }, 401);
  const b = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const act = String(b.action ?? '');
  const id = Number(b.id);
  const text = (k: string, max: number) => String(b[k] ?? '').trim().slice(0, max);

  const mySpaces = await spacesFor(user);
  if (act === 'post') {
    const title = text('title', 140), body = text('body', 5000);
    const space = isSpace(b.space) ? b.space : mySpaces[0];
    if (!space || !mySpaces.includes(space)) return json({ error: 'forbidden' }, 403);
    const topic = TOPICS.some(([k]) => k === b.topic) ? String(b.topic) : 'general';
    if (!title || !body) return json({ error: 'empty' }, 400);
    if (!(await rateLimit(`post:${user.id}`, 8, 3600))) return json({ error: 'slow_down' }, 429);
    const r = await E.DB.prepare('INSERT INTO posts (user_id, space, topic, title, body) VALUES (?, ?, ?, ?, ?) RETURNING id').bind(user.id, space, topic, title, body).first<{ id: number }>();
    if (!user.is_admin) await sendMail(E.REPLY_TO, `New community post: ${title}`,
      layout({ label: 'Community', title: 'A new post', intro: `${esc(user.name || user.email)} posted in the community (${SPACES[space].toLowerCase()}).`, body: p(`<b>${esc(title)}</b><br>${esc(body.slice(0, 300))}`) + button(`${E.SITE_URL}/sign-in/?next=/student/community/${r!.id}/`, 'Open the post'), signoff: false }),
      `${user.name || user.email} posted "${title}": ${E.SITE_URL}/student/community/${r!.id}/`).catch(() => {});
    return json({ ok: true, id: r!.id });
  }
  const post = await E.DB.prepare('SELECT id, user_id, title, hidden, space FROM posts WHERE id = ?').bind(id).first<{ id: number; user_id: number; title: string; hidden: number; space: string }>();
  if (!post || (post.hidden && !user.is_admin) || !mySpaces.includes(post.space as never)) return json({ error: 'not_found' }, 404);

  if (act === 'reply') {
    const body = text('body', 3000);
    if (!body) return json({ error: 'empty' }, 400);
    if (!(await rateLimit(`reply:${user.id}`, 40, 3600))) return json({ error: 'slow_down' }, 429);
    await E.DB.batch([
      E.DB.prepare('INSERT INTO post_replies (post_id, user_id, body) VALUES (?, ?, ?)').bind(post.id, user.id, body),
      E.DB.prepare('UPDATE posts SET last_at = unixepoch() WHERE id = ?').bind(post.id),
    ]);
    // The author hears about replies to their post (at most one email per post every 6 hours).
    if (post.user_id !== user.id && (await rateLimit(`replymail:${post.id}`, 1, 21600))) {
      const a = await E.DB.prepare('SELECT email FROM users WHERE id = ?').bind(post.user_id).first<{ email: string }>();
      if (a) await sendMail(a.email, `New reply: ${post.title}`,
        layout({ label: 'Community', title: 'A new reply', intro: `${esc(user.is_admin ? 'Inês' : (user.name || 'Someone').split(/\s+/)[0])} replied to your post "${esc(post.title)}".`, body: button(`${E.SITE_URL}/sign-in/?next=/student/community/${post.id}/`, 'Open the post') }),
        `New reply to "${post.title}": ${E.SITE_URL}/student/community/${post.id}/`).catch(() => {});
    }
    return json({ ok: true });
  }
  if (act === 'like') {
    const had = await E.DB.prepare('SELECT 1 FROM post_likes WHERE post_id = ? AND user_id = ?').bind(post.id, user.id).first();
    await E.DB.prepare(had ? 'DELETE FROM post_likes WHERE post_id = ? AND user_id = ?' : 'INSERT OR IGNORE INTO post_likes (post_id, user_id) VALUES (?, ?)').bind(post.id, user.id).run();
    const n = (await E.DB.prepare('SELECT COUNT(*) AS n FROM post_likes WHERE post_id = ?').bind(post.id).first<{ n: number }>())?.n ?? 0;
    return json({ ok: true, liked: !had, likes: n });
  }
  if (act === 'delete') {
    if (post.user_id !== user.id && !user.is_admin) return json({ error: 'forbidden' }, 403);
    await E.DB.prepare('DELETE FROM posts WHERE id = ?').bind(post.id).run();
    return json({ ok: true });
  }
  if (act === 'delete_reply') {
    await E.DB.prepare('DELETE FROM post_replies WHERE id = ? AND post_id = ? AND (user_id = ? OR ? = 1)').bind(Number(b.reply), post.id, user.id, user.is_admin ? 1 : 0).run();
    return json({ ok: true });
  }
  if (!user.is_admin) return json({ error: 'forbidden' }, 403);
  if (act === 'pin') { await E.DB.prepare('UPDATE posts SET pinned = 1 - pinned WHERE id = ?').bind(post.id).run(); return json({ ok: true }); }
  if (act === 'hide') { await E.DB.prepare('UPDATE posts SET hidden = 1 - hidden WHERE id = ?').bind(post.id).run(); return json({ ok: true }); }
  if (act === 'hide_reply') { await E.DB.prepare('UPDATE post_replies SET hidden = 1 - hidden WHERE id = ? AND post_id = ?').bind(Number(b.reply), post.id).run(); return json({ ok: true }); }
  return json({ error: 'invalid' }, 400);
};
