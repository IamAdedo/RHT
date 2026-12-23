import { NextRequest, NextResponse } from 'next/server';
import { desc, eq } from 'drizzle-orm';
import { getDb, solarProjects, statusAuditLogs } from '@riva/db';
import { getSessionUser, requireStaff } from '@/lib/session';
import { apiError, isUuid } from '@/lib/api';
import { serializeSolar } from '@/lib/serializers';

const SOLAR_STATUSES = [
  'lead_received',
  'site_survey_scheduled',
  'quote_sent',
  'deposit_paid',
  'installation_in_progress',
  'commissioned',
] as const;

const STAFF_ROLES = ['super_admin', 'solar_manager'];

/** Generate a unique SOL-YEAR-NNNN project number. */
async function nextProjectNumber(db: ReturnType<typeof getDb>) {
  const year = new Date().getFullYear();
  for (let attempt = 0; attempt < 10; attempt++) {
    const candidate = `SOL-${year}-${Math.floor(1000 + Math.random() * 9000)}`;
    const [existing] = await db
      .select({ id: solarProjects.id })
      .from(solarProjects)
      .where(eq(solarProjects.projectNumber, candidate))
      .limit(1);
    if (!existing) return candidate;
  }
  return `SOL-${year}-${Date.now().toString().slice(-5)}`;
}

/**
 * POST /api/solar  public intake (guests and signed-in customers).
 * Staff may also set the starting status.
 * GET  /api/solar  staff: list all solar leads.
 * PATCH /api/solar staff: edit a project / advance its status.
 * DELETE /api/solar?id=... staff: remove a project (audited).
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    if (!body.property_type || !Array.isArray(body.power_load_appliances)) {
      return NextResponse.json({ error: 'property_type and power_load_appliances are required' }, { status: 400 });
    }

    const user = await getSessionUser();
    const isStaff = !!user && STAFF_ROLES.includes(user.role);

    let status: (typeof SOLAR_STATUSES)[number] = 'lead_received';
    if (body.current_status !== undefined) {
      if (!isStaff) return NextResponse.json({ error: 'Only staff can set a status.' }, { status: 403 });
      if (!SOLAR_STATUSES.includes(body.current_status)) {
        return NextResponse.json({ error: 'Invalid solar status.' }, { status: 400 });
      }
      status = body.current_status;
    }

    const db = getDb();
    const projectNumber = await nextProjectNumber(db);

    const [row] = await db
      .insert(solarProjects)
      .values({
        projectNumber,
        customerId: isUuid(body.customer_id) ? body.customer_id : user?.id ?? null,
        propertyType: String(body.property_type),
        powerLoadAppliances: body.power_load_appliances,
        recommendedKva: body.recommended_kva ? String(body.recommended_kva) : null,
        guestInfo: body.guest_info ?? null,
        currentStatus: status,
      })
      .returning();

    await db.insert(statusAuditLogs).values({
      entityId: row.id,
      entityType: 'solar',
      status,
      notes: isStaff
        ? `Solar project created by staff (${user?.email}). Recommended capacity: ${row.recommendedKva ?? 'pending'}.`
        : `Solar survey request logged for a ${row.propertyType} property. Recommended capacity: ${row.recommendedKva ?? 'pending'}.`,
      updatedBy: user?.id ?? null,
    });

    return NextResponse.json(serializeSolar(row), { status: 201 });
  } catch (err) {
    return apiError(err);
  }
}

export async function GET() {
  try {
    await requireStaff(STAFF_ROLES);
    const db = getDb();
    const rows = await db.select().from(solarProjects).orderBy(desc(solarProjects.createdAt));
    return NextResponse.json(rows.map(serializeSolar));
  } catch (err) {
    return apiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await requireStaff(STAFF_ROLES);
    const body = await req.json();
    if (!isUuid(body.id)) {
      return NextResponse.json({ error: 'A valid project id is required' }, { status: 400 });
    }

    const db = getDb();
    const [project] = await db.select().from(solarProjects).where(eq(solarProjects.id, body.id)).limit(1);
    if (!project) return NextResponse.json({ error: 'Solar project not found' }, { status: 404 });

    const updates: Record<string, unknown> = {};
    if (body.current_status !== undefined) {
      if (!SOLAR_STATUSES.includes(body.current_status)) {
        return NextResponse.json({ error: 'Invalid solar status.' }, { status: 400 });
      }
      updates.currentStatus = body.current_status;
    }
    if (body.property_type !== undefined) updates.propertyType = String(body.property_type);
    if (body.recommended_kva !== undefined) updates.recommendedKva = body.recommended_kva ? String(body.recommended_kva) : null;
    if (body.guest_info !== undefined) updates.guestInfo = body.guest_info;
    if (body.power_load_appliances !== undefined && Array.isArray(body.power_load_appliances)) {
      updates.powerLoadAppliances = body.power_load_appliances;
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: 'No supported fields to update' }, { status: 400 });
    }

    const [row] = await db.update(solarProjects).set(updates).where(eq(solarProjects.id, project.id)).returning();

    if (updates.currentStatus !== undefined && updates.currentStatus !== project.currentStatus) {
      await db.insert(statusAuditLogs).values({
        entityId: row.id,
        entityType: 'solar',
        status: String(updates.currentStatus),
        notes: `Solar project manager update: ${body.notes || 'Status changed.'}`,
        updatedBy: user.id,
      });
    }

    return NextResponse.json(serializeSolar(row));
  } catch (err) {
    return apiError(err);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const user = await requireStaff(STAFF_ROLES);
    const id = req.nextUrl.searchParams.get('id');
    if (!isUuid(id)) return NextResponse.json({ error: 'A valid project id is required' }, { status: 400 });

    const db = getDb();
    const [row] = await db.delete(solarProjects).where(eq(solarProjects.id, id)).returning();
    if (!row) return NextResponse.json({ error: 'Solar project not found' }, { status: 404 });

    await db.insert(statusAuditLogs).values({
      entityId: row.id,
      entityType: 'solar',
      status: 'deleted',
      notes: `Solar project ${row.projectNumber} deleted by ${user.email}.`,
      updatedBy: user.id,
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    return apiError(err);
  }
}
