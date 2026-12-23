import { NextRequest, NextResponse } from 'next/server';
import { and, desc, eq } from 'drizzle-orm';
import { getDb, productChangeRequests, products, statusAuditLogs } from '@riva/db';
import { requireStaff } from '@/lib/session';
import { apiError, isUuid } from '@/lib/api';
import { serializeProduct } from '@/lib/serializers';
import { normalizeNewProduct, normalizeProductUpdates } from '@/lib/catalog-writes';

/**
 * Catalog API.
 *
 * Write rules (see productChangeRequests):
 * - super_admin: every write applies immediately.
 * - sales_manager ("store manager"): create, price change and delete become
 *   review requests; other edits apply immediately.
 */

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

/** POST /api/products  create a listing (reviewed when a store manager does it). */
export async function POST(req: NextRequest) {
  try {
    const staff = await requireStaff(['super_admin', 'sales_manager']);
    const body = await req.json();
    const values = normalizeNewProduct(body);
    const db = getDb();

    if (staff.role !== 'super_admin') {
      const [request] = await db
        .insert(productChangeRequests)
        .values({
          requestType: 'create',
          productTitle: values.title,
          payload: values,
          requestedBy: staff.id,
        })
        .returning();

      await db.insert(statusAuditLogs).values({
        entityId: request.id,
        entityType: 'product',
        status: 'creation_requested',
        notes: `Creation of "${values.title}" requested by ${staff.email}; awaiting super admin review.`,
        updatedBy: staff.id,
      });

      return NextResponse.json(
        {
          pendingReview: true,
          requestId: request.id,
          message: 'Product creation submitted for super admin review.',
        },
        { status: 202 }
      );
    }

    const [row] = await db.insert(products).values(values).returning();
    return NextResponse.json(serializeProduct(row), { status: 201 });
  } catch (err) {
    return apiError(err);
  }
}

/** PATCH /api/products  edit a listing; price changes need review for store managers. */
export async function PATCH(req: NextRequest) {
  try {
    const staff = await requireStaff(['super_admin', 'sales_manager']);
    const body = await req.json();
    if (!isUuid(body.id)) {
      return NextResponse.json({ error: 'A valid product id is required' }, { status: 400 });
    }

    const db = getDb();
    const [product] = await db.select().from(products).where(eq(products.id, body.id)).limit(1);
    if (!product) return NextResponse.json({ error: 'Product not found' }, { status: 404 });

    const updates = normalizeProductUpdates(body);

    // Price changes by a store manager wait for a super admin.
    let pendingPriceChange = false;
    let requestId: string | undefined;
    const requestedPrice = updates.price as string | undefined;

    if (
      requestedPrice !== undefined &&
      Number(requestedPrice) !== Number(product.price) &&
      staff.role !== 'super_admin'
    ) {
      const [request] = await db
        .insert(productChangeRequests)
        .values({
          requestType: 'update',
          productId: product.id,
          productTitle: product.title,
          payload: { price: requestedPrice },
          requestedBy: staff.id,
        })
        .returning();

      pendingPriceChange = true;
      requestId = request.id;
      delete updates.price;

      await db.insert(statusAuditLogs).values({
        entityId: product.id,
        entityType: 'product',
        status: 'price_change_requested',
        notes: `Price change for "${product.title}" from ₦${Number(product.price).toLocaleString('en-NG')} to ₦${Number(requestedPrice).toLocaleString('en-NG')} requested by ${staff.email}; awaiting super admin review.`,
        updatedBy: staff.id,
      });
    }

    let row = product;
    if (Object.keys(updates).length > 0) {
      [row] = await db.update(products).set(updates).where(eq(products.id, product.id)).returning();
    }

    if (pendingPriceChange) {
      return NextResponse.json(
        {
          pendingReview: true,
          requestId,
          message: 'Price change submitted for super admin review.',
          product: serializeProduct(row),
        },
        { status: 202 }
      );
    }

    return NextResponse.json(serializeProduct(row));
  } catch (err) {
    return apiError(err);
  }
}

/** DELETE /api/products?id=...  super_admin deletes now; store managers request a review. */
export async function DELETE(req: NextRequest) {
  try {
    const staff = await requireStaff(['super_admin', 'sales_manager']);
    const id = req.nextUrl.searchParams.get('id');
    if (!isUuid(id)) return NextResponse.json({ error: 'A valid product id is required' }, { status: 400 });

    const db = getDb();
    const [product] = await db.select().from(products).where(eq(products.id, id)).limit(1);
    if (!product) return NextResponse.json({ error: 'Product not found' }, { status: 404 });

    // Higher ops: delete now, keep the audit trail.
    if (staff.role === 'super_admin') {
      await db.delete(products).where(eq(products.id, id));
      await db.insert(statusAuditLogs).values({
        entityId: product.id,
        entityType: 'product',
        status: 'deleted',
        notes: `Product "${product.title}" deleted by super admin (${staff.email}).`,
        updatedBy: staff.id,
      });
      return NextResponse.json({ success: true, deleted: true });
    }

    // Store manager: request a review instead of deleting.
    const [existing] = await db
      .select({ id: productChangeRequests.id })
      .from(productChangeRequests)
      .where(
        and(
          eq(productChangeRequests.productId, id),
          eq(productChangeRequests.status, 'pending')
        )
      )
      .limit(1);

    if (existing) {
      return NextResponse.json(
        {
          success: true,
          pendingReview: true,
          requestId: existing.id,
          message: 'A review for this product is already pending.',
        },
        { status: 202 }
      );
    }

    const [request] = await db
      .insert(productChangeRequests)
      .values({
        requestType: 'delete',
        productId: product.id,
        productTitle: product.title,
        requestedBy: staff.id,
      })
      .returning();

    await db.insert(statusAuditLogs).values({
      entityId: product.id,
      entityType: 'product',
      status: 'deletion_requested',
      notes: `Deletion requested for "${product.title}" by ${staff.email}; awaiting super admin review.`,
      updatedBy: staff.id,
    });

    return NextResponse.json(
      { success: true, pendingReview: true, requestId: request.id, message: 'Deletion submitted for review.' },
      { status: 202 }
    );
  } catch (err) {
    return apiError(err);
  }
}
