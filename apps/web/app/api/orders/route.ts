import { NextRequest, NextResponse } from 'next/server';
import { desc, eq } from 'drizzle-orm';
import { getDb, orders, statusAuditLogs } from '@riva/db';
import { requireStaff } from '@/lib/session';
import { apiError } from '@/lib/api';
import { serializeOrder } from '@/lib/serializers';

/** GET /api/orders  staff: all orders (sales dashboard) */
export async function GET() {
  try {
    await requireStaff(['super_admin', 'sales_manager']);
    const db = getDb();
    const rows = await db.select().from(orders).orderBy(desc(orders.createdAt));
    return NextResponse.json(rows.map(serializeOrder));
  } catch (err) {
    return apiError(err);
  }
}

/** PATCH /api/orders  staff: change order status and write the audit trail */
export async function PATCH(req: NextRequest) {
  try {
    const user = await requireStaff(['super_admin', 'sales_manager']);
    const body = await req.json();
    if (!body.id || !body.current_status) {
      return NextResponse.json({ error: 'id and current_status are required' }, { status: 400 });
    }

    const db = getDb();
    const [row] = await db
      .update(orders)
      .set({ currentStatus: body.current_status })
      .where(eq(orders.id, body.id))
      .returning();

    if (!row) return NextResponse.json({ error: 'Order not found' }, { status: 404 });

    await db.insert(statusAuditLogs).values({
      entityId: row.id,
      entityType: 'order',
      status: body.current_status,
      notes:
        body.notes ||
        `Order status manually overrode by staff to ${String(body.current_status).toUpperCase().replace(/_/g, ' ')}.`,
      updatedBy: user.id,
    });

    return NextResponse.json(serializeOrder(row));
  } catch (err) {
    return apiError(err);
  }
}
