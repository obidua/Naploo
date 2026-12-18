// Public listing rules, shared by hotel-service and search-service.
//  1. Test and demo properties are not shown in public lists (they stay reachable by direct id, so end-to-end tests still work).
//  2. Rating and review count come only from published reviews. A stored total with no reviews behind it is not shown.
import { sql } from 'drizzle-orm';

export const isTestListing = (name: unknown): boolean => /\b(test|demo)\b|delete me/i.test(String(name ?? ''));

export async function withRealReviews<T extends { id: string }>(db: any, rows: T[]): Promise<T[]> {
  if (!rows.length) return rows;
  try {
    const r: any = await db.execute(sql`SELECT partner_id, COUNT(*)::int AS cnt, ROUND(AVG(rating)::numeric, 1)::float AS avg
      FROM reviews WHERE status = 'published' GROUP BY partner_id`);
    const m = new Map<string, { cnt: number; avg: number }>();
    for (const x of (r.rows ?? r) as any[]) m.set(String(x.partner_id), { cnt: Number(x.cnt), avg: Number(x.avg) });
    return rows.map((p) => {
      const s = m.get(String(p.id));
      return { ...p, rating: s ? s.avg : 0, totalReviews: s ? s.cnt : 0 } as T;
    });
  } catch {
    return rows; // reviews table not there: leave as stored
  }
}

export async function publicRows<T extends { id: string; businessName?: string | null }>(db: any, rows: T[]): Promise<T[]> {
  return withRealReviews(db, rows.filter((p) => !isTestListing(p.businessName)));
}
