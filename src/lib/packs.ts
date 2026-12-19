// Packs come from the database, so Inês can add and edit them in her dashboard.
import { E } from './server';
import { toneOf, patternKey } from './levels';

export type Pack = {
  slug: string; level: string; short: string; title: string; kind: string; pages: number | null; audio: boolean;
  blurb: string; inside: string[]; price: string; priceCents: number; cover: string; pattern: string; coverImage: string | null; active: boolean;
};
type Row = { slug: string; title: string; level: string | null; price_cents: number; currency: string; active: number; short: string | null; kind: string | null;
  pages: number | null; has_audio: number; blurb: string | null; inside: string | null; cover: string | null; cover_image: string | null };

export const fmtPrice = (cents: number, currency = 'eur') =>
  new Intl.NumberFormat('pt-PT', { style: 'currency', currency: currency.toUpperCase(), minimumFractionDigits: cents % 100 ? 2 : 0 }).format(cents / 100).replace(/\s/g, '');

function map(r: Row): Pack {
  return {
    slug: r.slug, title: r.title, level: r.level ?? '', short: r.short || r.title, kind: r.kind || 'PDF pack', pages: r.pages, audio: !!r.has_audio,
    blurb: r.blurb ?? '', inside: (r.inside ?? '').split('\n').map((s) => s.trim()).filter(Boolean),
    price: fmtPrice(r.price_cents, r.currency), priceCents: r.price_cents, cover: toneOf(r.level).cls, pattern: patternKey(r.cover), coverImage: r.cover_image, active: !!r.active,
  };
}
const COLS = 'slug, title, level, price_cents, currency, active, short, kind, pages, has_audio, blurb, inside, cover, cover_image';

export async function getPacks(all = false): Promise<Pack[]> {
  const rows = (await E.DB.prepare(`SELECT ${COLS} FROM products ${all ? '' : 'WHERE active = 1'} ORDER BY position, created_at`).all<Row>()).results;
  return rows.map(map);
}
export async function getPack(slug: string): Promise<Pack | null> {
  const r = await E.DB.prepare(`SELECT ${COLS} FROM products WHERE slug = ?`).bind(slug).first<Row>();
  return r ? map(r) : null;
}
const ORDER = ['A1', 'A2', 'A1–A2', 'B1', 'B2', 'B1–B2', 'C1', 'C2'];
export const levelsOf = (packs: Pack[]) => [...new Set(packs.map((p) => p.level).filter(Boolean))].sort((a, b) => (ORDER.indexOf(a) + 99) % 99 - (ORDER.indexOf(b) + 99) % 99);
