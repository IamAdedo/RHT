import { and, eq } from 'drizzle-orm';
import { getDb, products as productsTable } from '@riva/db';
import type { Product } from '@/components/ProductCard';

/**
 * Server-side helpers that read the live Neon catalog. SEO surfaces (sitemap,
 * product metadata) use these with the static CATALOG as a fallback so the
 * build never breaks when the database is unreachable.
 */

type ProductRow = typeof productsTable.$inferSelect;

function toProduct(row: ProductRow): Product {
  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    category: row.category,
    condition: row.condition,
    price: Number(row.price),
    stock_quantity: row.stockQuantity,
    specs: row.specs as Product['specs'],
    images: row.images,
  };
}

export async function getLiveProducts(): Promise<Product[]> {
  try {
    const db = getDb();
    const rows = await db
      .select()
      .from(productsTable)
      .where(eq(productsTable.isActive, true));
    return rows.map(toProduct);
  } catch {
    return [];
  }
}

export async function getLiveProductBySlug(slug: string): Promise<Product | undefined> {
  try {
    const db = getDb();
    const [row] = await db
      .select()
      .from(productsTable)
      .where(and(eq(productsTable.slug, slug), eq(productsTable.isActive, true)))
      .limit(1);
    return row ? toProduct(row) : undefined;
  } catch {
    return undefined;
  }
}
