// Two communities, each only for its own students: the video course students, and the 1-1 lesson students.
// Inês sees and moderates both.
import { E } from './server';
export const TOPICS = [
  ['general', 'General'], ['questions', 'Questions'], ['grammar', 'Grammar'], ['vocabulary', 'Words & phrases'], ['portugal', 'Life in Portugal'], ['wins', 'Small wins'],
] as const;
export const SPACES = { course: 'Course students', private: '1-1 students' } as const;
export type Space = keyof typeof SPACES;
export const isSpace = (x: unknown): x is Space => x === 'course' || x === 'private';
/** The communities this person belongs to: course students own a video course, 1-1 students have lesson pages. */
export async function spacesFor(u: { id: number; is_admin: number }): Promise<Space[]> {
  if (u.is_admin) return ['course', 'private'];
  const [c, l] = await Promise.all([
    E.DB.prepare('SELECT 1 FROM courses WHERE published = 1 AND product_slug IN (SELECT product_slug FROM owned WHERE user_id = ?) LIMIT 1').bind(u.id).first(),
    E.DB.prepare('SELECT 1 FROM private_lessons WHERE user_id = ? LIMIT 1').bind(u.id).first(),
  ]);
  return [...(c ? ['course' as Space] : []), ...(l ? ['private' as Space] : [])];
}
export const topicName = (k: string) => TOPICS.find(([x]) => x === k)?.[1] ?? 'General';
export type Post = { id: number; user_id: number; space: string; topic: string; title: string; body: string; pinned: number; hidden: number; created_at: number; last_at: number;
  name: string | null; email: string; is_admin: number; avatar_key: string | null; replies: number; likes: number; liked: number };
export const displayName = (u: { name: string | null; email: string; is_admin: number }) => u.is_admin ? 'Inês' : (u.name || u.email.split('@')[0]).trim().split(/\s+/).slice(0, 2).map((w, i) => i ? `${w[0]}.` : w).join(' ');
/** Posts from the given communities (an empty list gives nothing; null gives every community, for Inês). */
export async function listPosts(viewer: { id: number; is_admin: number }, spaces: Space[] | null, topic = '', q = '', limit = 50) {
  if (spaces && !spaces.length) return [];
  const where = [viewer.is_admin ? '1' : 'p.hidden = 0'];
  const args: (string | number)[] = [viewer.id];
  if (spaces) where.push(`p.space IN (${spaces.map((x) => `'${x}'`).join(',')})`);
  if (topic) { where.push('p.topic = ?'); args.push(topic); }
  if (q) { where.push('(p.title LIKE ? OR p.body LIKE ?)'); args.push(`%${q}%`, `%${q}%`); }
  return (await E.DB.prepare(
    `SELECT p.id, p.user_id, p.space, p.topic, p.title, p.body, p.pinned, p.hidden, p.created_at, p.last_at, u.name, u.email, u.is_admin, u.avatar_key,
       (SELECT COUNT(*) FROM post_replies r WHERE r.post_id = p.id AND r.hidden = 0) AS replies,
       (SELECT COUNT(*) FROM post_likes l WHERE l.post_id = p.id) AS likes,
       (SELECT COUNT(*) FROM post_likes l WHERE l.post_id = p.id AND l.user_id = ?1) AS liked
     FROM posts p JOIN users u ON u.id = p.user_id WHERE ${where.join(' AND ')} ORDER BY p.pinned DESC, p.last_at DESC LIMIT ${Math.min(limit, 200)}`
  ).bind(...args).all<Post>()).results;
}
export const ago = (t: number) => {
  const s = Math.floor(Date.now() / 1000) - t;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 86400 * 2) return 'yesterday';
  if (s < 86400 * 7) return `${Math.floor(s / 86400)} days ago`;
  return new Date(t * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: s > 86400 * 300 ? 'numeric' : undefined, timeZone: 'Europe/Lisbon' });
};
