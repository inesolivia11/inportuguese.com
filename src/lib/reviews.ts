import { E } from './server';
export type Review = { id: number; name: string; email: string | null; country: string | null; level: string | null; title: string | null; text: string | null; rating: number;
  video: string | null; poster: string | null; duration: string | null; status: string; featured: number; source: string; review_date: number; created_at: number };
export async function publishedReviews(): Promise<Review[]> {
  return (await E.DB.prepare("SELECT * FROM reviews WHERE status = 'published' ORDER BY featured DESC, review_date DESC").all<Review>()).results;
}
export const reviewMonth = (t: number) => new Date(t * 1000).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
