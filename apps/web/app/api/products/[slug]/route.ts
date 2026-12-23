import { NextRequest, NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { getDb, products } from '@riva/db';
import { apiError } from '@/lib/api';
import { serializeProduct } from '@/lib/serializers';

/** GET /api/products/:slug  public: single active product */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await params;
    const db = getDb();
    const [row] = await db
      .select()
      .from(products)
      .where(and(eq(products.slug, slug), eq(products.isActive, true)))
      .limit(1);

    if (!row) return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    return NextResponse.json(serializeProduct(row));
  } catch (err) {
    return apiError(err);
  }
}
