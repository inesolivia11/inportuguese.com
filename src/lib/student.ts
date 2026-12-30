import { E, type User } from './server';

export type FileRow = { id: number; name: string; kind: string; size: number; created_at: number };
export type Purchase = { slug: string; title: string; level: string | null; created_at: number; paid: number; files: FileRow[] };
export type Share = FileRow & { share_id: number; note: string | null; downloaded_at: number | null; shared_at: number };

export const fmtDate = (t: number) => new Date(t * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
export function fmtSize(b: number) {
  if (b >= 1e9) return `${(b / 1e9).toFixed(1)} GB`;
  if (b >= 1e6) return `${(b / 1e6).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(b / 1e3))} KB`;
}

/** `preview`: for Inês (admin) in the Student area, every active pack shows as if bought, so she sees what students see. */
export async function purchasesFor(user: User, preview = false): Promise<Purchase[]> {
  const rows = preview && user.is_admin ? (await E.DB.prepare(
    `SELECT slug, title, level, created_at, 1 AS paid FROM products WHERE active = 1 ORDER BY position, created_at`
  ).all<Omit<Purchase, 'files'>>()).results : (await E.DB.prepare(
    // A bundle shows as the packs inside it (plus the bundle itself only if it has its own files).
    `SELECT slug, title, level, MIN(created_at) AS created_at, MAX(paid) AS paid FROM (
       SELECT p.product_slug AS slug, pr.title, pr.level, p.created_at, CASE WHEN p.stripe_session_id LIKE 'cs_%' THEN 1 ELSE 0 END AS paid
         FROM purchases p JOIN products pr ON pr.slug = p.product_slug
        WHERE p.user_id = ?1 AND (NOT EXISTS (SELECT 1 FROM bundle_items b WHERE b.bundle_slug = p.product_slug) OR EXISTS (SELECT 1 FROM product_files pf WHERE pf.product_slug = p.product_slug))
       UNION ALL
       SELECT b.item_slug, pr.title, pr.level, p.created_at, CASE WHEN p.stripe_session_id LIKE 'cs_%' THEN 1 ELSE 0 END
         FROM purchases p JOIN bundle_items b ON b.bundle_slug = p.product_slug JOIN products pr ON pr.slug = b.item_slug
        WHERE p.user_id = ?1
     ) GROUP BY slug ORDER BY created_at DESC`
  ).bind(user.id).all<Omit<Purchase, 'files'>>()).results;
  const out: Purchase[] = [];
  for (const r of rows) {
    const files = (await E.DB.prepare(
      'SELECT f.id, f.name, f.kind, f.size, f.created_at FROM product_files pf JOIN files f ON f.id = pf.file_id WHERE pf.product_slug = ? ORDER BY pf.position'
    ).bind(r.slug).all<FileRow>()).results;
    out.push({ ...r, files });
  }
  return out;
}

export async function sharesFor(user: User): Promise<Share[]> {
  return (await E.DB.prepare(
    `SELECT s.id AS share_id, s.note, s.downloaded_at, s.created_at AS shared_at, f.id, f.name, f.kind, f.size, f.created_at
     FROM shares s JOIN files f ON f.id = s.file_id WHERE s.user_id = ? ORDER BY s.created_at DESC`
  ).bind(user.id).all<Share>()).results;
}
