// Who can open which private file. Used by downloads, the in-page players and the PDF editor.
import { E, type User } from './server';
import { canPractise, type Deck } from './practice';

/** ok: the user may open this file. share: set when it was shared with them (to mark it downloaded). */
export async function fileAccess(user: User, id: number): Promise<{ ok: boolean; share: { id: number } | null }> {
  let share: { id: number } | null = null;
  if (!user.is_admin) {
    const bought = await E.DB.prepare(
      'SELECT 1 FROM owned p JOIN product_files pf ON pf.product_slug = p.product_slug WHERE p.user_id = ? AND pf.file_id = ? LIMIT 1'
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
      if (l) lesson = !!l.free_preview || (!!l.product_slug && !!(await E.DB.prepare('SELECT 1 FROM owned WHERE user_id = ? AND product_slug = ? LIMIT 1').bind(user.id, l.product_slug).first()));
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
    // Flashcard audio: anyone who can practise the deck.
    let audio = false;
    if (!bought && !share && !lesson && !mine) {
      const d = await E.DB.prepare('SELECT d.id, d.slug, d.title, d.subtitle, d.level, d.product_slug, d.owner_user_id, d.published, d.position FROM cards c JOIN decks d ON d.id = c.deck_id WHERE c.audio_file_id = ? LIMIT 1').bind(id).first<Deck>();
      audio = !!d && (await canPractise(user, d));
    }
    if (!bought && !share && !lesson && !mine && !audio) return { ok: false as const, share: null };
  }
  return { ok: true, share };
}
