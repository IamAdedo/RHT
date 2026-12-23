import { NextRequest, NextResponse } from 'next/server';
import { eq, sql } from 'drizzle-orm';
import { getDb, products } from '@riva/db';
import { requireStaff } from '@/lib/session';
import { apiError } from '@/lib/api';

/**
 * Categories are derived from the free-text `products.category` column, so
 * there is no separate table: GET groups the catalog, PATCH renames a category
 * across every product that uses it.
 *
 * GET   /api/admin/categories            → [{ category, count, active }]
 * PATCH /api/admin/categories {from,to}   → rename
 */
export async function GET() {
  try {
    await requireStaff(['super_admin', 'sales_manager']);
    const db = getDb();
    const rows = await db
      .select({
        category: products.category,
        count: sql<number>`count(*)::int`,
        active: sql<number>`count(*) filter (where ${products.isActive})::int`,
      })
      .from(products)
      .groupBy(products.category)
      .orderBy(products.category);

    return NextResponse.json(rows);
  } catch (err) {
    return apiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    await requireStaff(['super_admin', 'sales_manager']);
    const body = await req.json();
    const from = String(body.from || '').trim();
    const to = String(body.to || '').trim();

    if (!from || !to) {
      return NextResponse.json({ error: 'from and to are required' }, { status: 400 });
    }
    if (from === to) {
      return NextResponse.json({ updated: 0 });
    }

    const db = getDb();
    const updated = await db
      .update(products)
      .set({ category: to })
      .where(eq(products.category, from))
      .returning({ id: products.id });

    return NextResponse.json({ updated: updated.length });
  } catch (err) {
    return apiError(err);
  }
}
