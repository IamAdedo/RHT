import { NextRequest, NextResponse } from 'next/server';
import { desc, eq } from 'drizzle-orm';
import { getDb, repairTickets, statusAuditLogs } from '@riva/db';
import { getSessionUser, requireStaff } from '@/lib/session';
import { apiError, isUuid } from '@/lib/api';
import { serializeRepair } from '@/lib/serializers';

const REPAIR_STATUSES = [
  'submitted',
  'received',
  'diagnosing',
  'awaiting_approval',
  'repairing',
  'ready_for_pickup',
  'completed',
] as const;

const STAFF_ROLES = ['super_admin', 'repair_tech'];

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
 *                   Staff may set the starting status / estimate.
 * GET  /api/repairs  staff: list all tickets.
 * PATCH /api/repairs staff: edit a ticket / log diagnostics.
 * DELETE /api/repairs?id=... staff: remove a ticket (audited).
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    if (!body.device_model || !body.fault_description) {
      return NextResponse.json({ error: 'device_model and fault_description are required' }, { status: 400 });
    }

    const user = await getSessionUser();
    const isStaff = !!user && STAFF_ROLES.includes(user.role);

    let status: (typeof REPAIR_STATUSES)[number] = 'submitted';
    if (body.current_status !== undefined) {
      if (!isStaff) return NextResponse.json({ error: 'Only staff can set a status.' }, { status: 403 });
      if (!REPAIR_STATUSES.includes(body.current_status)) {
        return NextResponse.json({ error: 'Invalid repair status.' }, { status: 400 });
      }
      status = body.current_status;
    }

    const db = getDb();
    const ticketNumber = await nextTicketNumber(db);
    const estimated = body.estimated_cost !== undefined && isStaff ? String(body.estimated_cost) : null;

    const [row] = await db
      .insert(repairTickets)
      .values({
        ticketNumber,
        customerId: isUuid(body.customer_id) ? body.customer_id : user?.id ?? null,
        guestInfo: body.guest_info ?? null,
        deviceModel: String(body.device_model),
        faultDescription: String(body.fault_description),
        estimatedCost: estimated,
        currentStatus: status,
      })
      .returning();

    await db.insert(statusAuditLogs).values({
      entityId: row.id,
      entityType: 'repair',
      status,
      notes: isStaff
        ? `Repair ticket created by staff (${user?.email}).`
        : 'Repair booking ticket created and queued for technician diagnostic inspection.',
      updatedBy: user?.id ?? null,
    });

    return NextResponse.json(serializeRepair(row), { status: 201 });
  } catch (err) {
    return apiError(err);
  }
}

export async function GET() {
  try {
    await requireStaff(STAFF_ROLES);
    const db = getDb();
    const rows = await db.select().from(repairTickets).orderBy(desc(repairTickets.createdAt));
    return NextResponse.json(rows.map(serializeRepair));
  } catch (err) {
    return apiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await requireStaff(STAFF_ROLES);
    const body = await req.json();
    if (!isUuid(body.id)) {
      return NextResponse.json({ error: 'A valid ticket id is required' }, { status: 400 });
    }

    const db = getDb();
    const [ticket] = await db.select().from(repairTickets).where(eq(repairTickets.id, body.id)).limit(1);
    if (!ticket) return NextResponse.json({ error: 'Repair ticket not found' }, { status: 404 });

    const updates: Record<string, unknown> = {};
    if (body.current_status !== undefined) {
      if (!REPAIR_STATUSES.includes(body.current_status)) {
        return NextResponse.json({ error: 'Invalid repair status.' }, { status: 400 });
      }
      updates.currentStatus = body.current_status;
    }
    if (body.estimated_cost !== undefined) {
      updates.estimatedCost = body.estimated_cost === null ? null : String(body.estimated_cost);
    }
    if (body.device_model !== undefined) updates.deviceModel = String(body.device_model);
    if (body.fault_description !== undefined) updates.faultDescription = String(body.fault_description);
    if (body.guest_info !== undefined) updates.guestInfo = body.guest_info;

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: 'No supported fields to update' }, { status: 400 });
    }

    const [row] = await db.update(repairTickets).set(updates).where(eq(repairTickets.id, ticket.id)).returning();

    if (updates.currentStatus !== undefined && updates.currentStatus !== ticket.currentStatus) {
      await db.insert(statusAuditLogs).values({
        entityId: row.id,
        entityType: 'repair',
        status: String(updates.currentStatus),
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

export async function DELETE(req: NextRequest) {
  try {
    const user = await requireStaff(STAFF_ROLES);
    const id = req.nextUrl.searchParams.get('id');
    if (!isUuid(id)) return NextResponse.json({ error: 'A valid ticket id is required' }, { status: 400 });

    const db = getDb();
    const [row] = await db.delete(repairTickets).where(eq(repairTickets.id, id)).returning();
    if (!row) return NextResponse.json({ error: 'Repair ticket not found' }, { status: 404 });

    await db.insert(statusAuditLogs).values({
      entityId: row.id,
      entityType: 'repair',
      status: 'deleted',
      notes: `Repair ticket ${row.ticketNumber} deleted by ${user.email}.`,
      updatedBy: user.id,
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    return apiError(err);
  }
}
