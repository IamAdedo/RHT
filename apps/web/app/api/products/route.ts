import { NextRequest, NextResponse } from 'next/server';
import { desc, eq } from 'drizzle-orm';
import { getDb, products } from '@riva/db';
import { requireStaff } from '@/lib/session';
import { apiError, isUuid } from '@/lib/api';
import { serializeProduct } from '@/lib/serializers';

/**
 * GET /api/products          public, active products only
 * GET /api/products?all=1    staff, every product (inventory manager)
 */
export async function GET(req: NextRequest) {
  try {
    const all = req.nextUrl.searchParams.get('all') === '1';
    if (all) await requireStaff(['super_admin', 'sales_manager']);

    const db = getDb();
    const rows = all
      ? await db.select().from(products).orderBy(desc(products.createdAt))
      : await db
          .select()
          .from(products)
          .where(eq(products.isActive, true))
          .orderBy(desc(products.createdAt));

    return NextResponse.json(rows.map(serializeProduct));
  } catch (err) {
    return apiError(err);
  }
}

/** POST /api/products  staff: create a catalog listing */
export async function POST(req: NextRequest) {
  try {
    await requireStaff(['super_admin', 'sales_manager']);
    const body = await req.json();

    if (!body.title || !body.category || !body.condition || body.price == null) {
      return NextResponse.json({ error: 'title, category, condition and price are required' }, { status: 400 });
    }

    const slug =
      body.slug ||
      String(body.title)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');

    const db = getDb();
    const [row] = await db
      .insert(products)
      .values({
        title: body.title,
        slug,
        category: body.category,
        condition: body.condition,
        price: String(body.price),
        stockQuantity: body.stock_quantity ?? 0,
        specs: body.specs ?? null,
        testingChecklist: body.testing_checklist ?? null,
        images: body.images ?? [],
        isActive: body.is_active ?? true,
      })
      .returning();

    return NextResponse.json(serializeProduct(row), { status: 201 });
  } catch (err) {
    return apiError(err);
  }
}

/** PATCH /api/products  staff: update stock / active flag / details */
export async function PATCH(req: NextRequest) {  try {
    await requireStaff(['super_admin', 'sales_manager']);
    const body = await req.json();
    if (!isUuid(body.id)) return NextResponse.json({ error: 'A valid product id is required' }, { status: 400 });

    const updates: Record<string, unknown> = {};
    if (body.stock_quantity !== undefined) updates.stockQuantity = body.stock_quantity;
    if (body.is_active !== undefined) updates.isActive = body.is_active;
    if (body.title !== undefined) updates.title = body.title;
    if (body.price !== undefined) updates.price = String(body.price);
    if (body.category !== undefined) updates.category = body.category;
    if (body.condition !== undefined) updates.condition = body.condition;
    if (body.specs !== undefined) updates.specs = body.specs;
    if (body.testing_checklist !== undefined) updates.testingChecklist = body.testing_checklist;
    if (body.images !== undefined) updates.images = body.images;

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: 'No supported fields to update' }, { status: 400 });
    }

    const db = getDb();
    const [row] = await db.update(products).set(updates).where(eq(products.id, body.id)).returning();
    if (!row) return NextResponse.json({ error: 'Product not found' }, { status: 404 });

    return NextResponse.json(serializeProduct(row));
  } catch (err) {
    return apiError(err);
  }
}

/** DELETE /api/products?id=...  staff: remove a catalog listing */
export async function DELETE(req: NextRequest) {
  try {
    await requireStaff(['super_admin', 'sales_manager']);
    const id = req.nextUrl.searchParams.get('id');
    if (!isUuid(id)) return NextResponse.json({ error: 'A valid product id is required' }, { status: 400 });

    const db = getDb();
    const deleted = await db
      .delete(products)
      .where(eq(products.id, id))
      .returning({ id: products.id });

    if (deleted.length === 0) return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch (err) {
    return apiError(err);
  }
}
