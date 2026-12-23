import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb, orders, statusAuditLogs } from '@riva/db';
import { requireStaff } from '@/lib/session';
import { apiError, isUuid } from '@/lib/api';
import { pinMatches } from '@/lib/receipts';
import { serializeOrder } from '@/lib/serializers';

/**
 * POST /api/orders/confirm-pickup  staff
 * Body: { id, pin }
 * Hands an order over only when the buyer's 4-digit pickup PIN matches, then
 * closes the order with an audit entry.
 */
export async function POST(req: NextRequest) {
  try {
    const staff = await requireStaff(['super_admin', 'sales_manager', 'repair_tech']);
    const body = await req.json();
    if (!isUuid(body.id) || !body.pin) {
      return NextResponse.json({ error: 'A valid id and pin are required' }, { status: 400 });
    }

    const db = getDb();
    const [order] = await db.select().from(orders).where(eq(orders.id, body.id)).limit(1);
    if (!order) return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    if (order.currentStatus === 'completed') {
      return NextResponse.json({ error: 'Order is already completed' }, { status: 409 });
    }
    if (!pinMatches(String(body.pin), order.pickupPin)) {
      return NextResponse.json({ error: 'Invalid pickup PIN for this order.' }, { status: 401 });
    }

    const [row] = await db
      .update(orders)
      .set({ currentStatus: 'completed' })
      .where(eq(orders.id, order.id))
      .returning();

    await db.insert(statusAuditLogs).values({
      entityId: row.id,
      entityType: 'order',
      status: 'completed',
      notes: `Hand-over confirmed with the buyer's pickup PIN. Receipt ${order.receiptCode}.`,
      updatedBy: staff.id,
    });

    return NextResponse.json(serializeOrder(row));
  } catch (err) {
    return apiError(err);
  }
}
