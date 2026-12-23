import { NextRequest, NextResponse } from 'next/server';
import { desc, eq } from 'drizzle-orm';
import { getDb, productChangeRequests, products, statusAuditLogs } from '@riva/db';
import { requireStaff, HttpError } from '@/lib/session';
import { apiError, isUuid } from '@/lib/api';
import { serializeChangeRequest, serializeProduct } from '@/lib/serializers';
import { normalizeProductUpdates } from '@/lib/catalog-writes';

/**
 * Product change reviews.
 * GET   staff: super_admin sees all requests, sales_manager only their own.
 * PATCH super_admin: { id, action: 'approve' | 'reject', notes? }.
 *       Approving applies the stored change (create / price update / delete).
 */
export async function GET() {
  try {
    const staff = await requireStaff(['super_admin', 'sales_manager']);
    const db = getDb();

    const rows =
      staff.role === 'super_admin'
        ? await db.select().from(productChangeRequests).orderBy(desc(productChangeRequests.createdAt))
        : await db
            .select()
            .from(productChangeRequests)
            .where(eq(productChangeRequests.requestedBy, staff.id))
            .orderBy(desc(productChangeRequests.createdAt));

    return NextResponse.json(rows.map(serializeChangeRequest));
  } catch (err) {
    return apiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const staff = await requireStaff(['super_admin']);
    const body = await req.json();

    if (!isUuid(body.id)) {
      return NextResponse.json({ error: 'A valid request id is required' }, { status: 400 });
    }
    if (!['approve', 'reject'].includes(body.action)) {
      return NextResponse.json({ error: "action must be 'approve' or 'reject'" }, { status: 400 });
    }

    const db = getDb();
    const [request] = await db
      .select()
      .from(productChangeRequests)
      .where(eq(productChangeRequests.id, body.id))
      .limit(1);

    if (!request) return NextResponse.json({ error: 'Request not found' }, { status: 404 });
    if (request.status !== 'pending') {
      return NextResponse.json({ error: 'This request was already reviewed' }, { status: 409 });
    }

    const payload = (request.payload ?? {}) as Record<string, any>;
    let applied: unknown = null;
    let createdProductId: string | null = null;

    if (body.action === 'approve') {
      try {
        if (request.requestType === 'create') {
          const [row] = await db.insert(products).values(payload as any).returning();
          applied = serializeProduct(row);
          createdProductId = row.id;
        } else if (request.requestType === 'update') {
          if (!request.productId) throw new HttpError(409, 'The product no longer exists.');
          const updates = normalizeProductUpdates(payload);
          const [row] = await db
            .update(products)
            .set(updates)
            .where(eq(products.id, request.productId))
            .returning();
          if (!row) throw new HttpError(409, 'The product no longer exists.');
          applied = serializeProduct(row);
        } else {
          if (request.productId) {
            await db.delete(products).where(eq(products.id, request.productId));
          }
          applied = { deleted: true };
        }
      } catch (err: any) {
        // Leave the request pending so it can be fixed or rejected.
        return NextResponse.json(
          { error: `Could not apply the change: ${err?.message ?? 'unknown error'}` },
          { status: 409 }
        );
      }
    }

    const [updated] = await db
      .update(productChangeRequests)
      .set({
        status: body.action === 'approve' ? 'approved' : 'rejected',
        // A delete removes the product, so the request keeps no product id.
        productId:
          createdProductId ??
          (request.requestType === 'delete' && body.action === 'approve' ? null : request.productId),
        reviewedBy: staff.id,
        reviewedAt: new Date(),
        notes: body.notes ?? request.notes,
      })
      .where(eq(productChangeRequests.id, request.id))
      .returning();

    await db.insert(statusAuditLogs).values({
      entityId: updated.productId ?? updated.id,
      entityType: 'product',
      status: body.action === 'approve' ? `${request.requestType}_approved` : `${request.requestType}_rejected`,
      notes:
        body.action === 'approve'
          ? `${request.requestType} of "${request.productTitle}" approved by ${staff.email}.`
          : `${request.requestType} of "${request.productTitle}" rejected by ${staff.email}.`,
      updatedBy: staff.id,
    });

    return NextResponse.json({ request: serializeChangeRequest(updated), applied });
  } catch (err) {
    return apiError(err);
  }
}
