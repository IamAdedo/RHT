import { NextRequest, NextResponse } from 'next/server';
import { desc, eq } from 'drizzle-orm';
import { getDb, repairTickets, statusAuditLogs } from '@riva/db';
import { getSessionUser, requireStaff } from '@/lib/session';
import { apiError } from '@/lib/api';
import { serializeRepair } from '@/lib/serializers';

/** Generate a unique REP-YEAR-NNNN ticket number. */
async function nextTicketNumber(db: ReturnType<typeof getDb>) {
  const year = new Date().getFullYear();
  for (let attempt = 0; attempt < 10; attempt++) {
    const candidate = `REP-${year}-${Math.floor(1000 + Math.random() * 9000)}`;
    const [existing] = await db
      .select({ id: repairTickets.id })
      .from(repairTickets)
      .where(eq(repairTickets.ticketNumber, candidate))
      .limit(1);
    if (!existing) return candidate;
  }
  return `REP-${year}-${Date.now().toString().slice(-5)}`;
}

/**
 * POST /api/repairs  public: book a repair (guest or signed-in customer).
 * GET  /api/repairs  staff: list all tickets.
 * PATCH /api/repairs staff: update status / estimate and log diagnostics.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    if (!body.device_model || !body.fault_description) {
      return NextResponse.json({ error: 'device_model and fault_description are required' }, { status: 400 });
    }

    const user = await getSessionUser();
    const db = getDb();
    const ticketNumber = await nextTicketNumber(db);

    const [row] = await db
      .insert(repairTickets)
      .values({
        ticketNumber,
        customerId: user?.id ?? null,
        guestInfo: body.guest_info ?? null,
        deviceModel: body.device_model,
        faultDescription: body.fault_description,
        currentStatus: 'submitted',
      })
      .returning();

    await db.insert(statusAuditLogs).values({
      entityId: row.id,
      entityType: 'repair',
      status: 'submitted',
      notes: 'Repair booking ticket created and queued for technician diagnostic inspection.',
    });

    return NextResponse.json(serializeRepair(row), { status: 201 });
  } catch (err) {
    return apiError(err);
  }
}

export async function GET() {
  try {
    await requireStaff(['super_admin', 'repair_tech']);
    const db = getDb();
    const rows = await db.select().from(repairTickets).orderBy(desc(repairTickets.createdAt));
    return NextResponse.json(rows.map(serializeRepair));
  } catch (err) {
    return apiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await requireStaff(['super_admin', 'repair_tech']);
    const body = await req.json();
    if (!body.id) return NextResponse.json({ error: 'id is required' }, { status: 400 });

    const db = getDb();
    const updates: Record<string, unknown> = {};
    if (body.current_status !== undefined) updates.currentStatus = body.current_status;
    if (body.estimated_cost !== undefined) updates.estimatedCost = String(body.estimated_cost);

    const [row] = await db
      .update(repairTickets)
      .set(updates)
      .where(eq(repairTickets.id, body.id))
      .returning();

    if (!row) return NextResponse.json({ error: 'Repair ticket not found' }, { status: 404 });

    if (body.current_status !== undefined) {
      await db.insert(statusAuditLogs).values({
        entityId: row.id,
        entityType: 'repair',
        status: body.current_status,
        notes: `Technician log: ${body.notes || 'Status updated.'}${
          body.estimated_cost !== undefined
            ? `. Estimated repair charge: ₦${Number(body.estimated_cost).toLocaleString('en-NG')}.`
            : ''
        }`,
        updatedBy: user.id,
      });
    }

    return NextResponse.json(serializeRepair(row));
  } catch (err) {
    return apiError(err);
  }
}
