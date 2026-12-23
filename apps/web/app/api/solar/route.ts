import { NextRequest, NextResponse } from 'next/server';
import { desc, eq } from 'drizzle-orm';
import { getDb, solarProjects, statusAuditLogs } from '@riva/db';
import { getSessionUser, requireStaff } from '@/lib/session';
import { apiError } from '@/lib/api';
import { serializeSolar } from '@/lib/serializers';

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
 * POST /api/solar  public: request a survey (guest or signed-in customer).
 * GET  /api/solar  staff: list all solar leads.
 * PATCH /api/solar staff: advance a lead and log notes.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    if (!body.property_type || !Array.isArray(body.power_load_appliances)) {
      return NextResponse.json({ error: 'property_type and power_load_appliances are required' }, { status: 400 });
    }

    const user = await getSessionUser();
    const db = getDb();
    const projectNumber = await nextProjectNumber(db);

    const [row] = await db
      .insert(solarProjects)
      .values({
        projectNumber,
        customerId: user?.id ?? null,
        propertyType: body.property_type,
        powerLoadAppliances: body.power_load_appliances,
        recommendedKva: body.recommended_kva ?? null,
        guestInfo: body.guest_info ?? null,
        currentStatus: 'lead_received',
      })
      .returning();

    await db.insert(statusAuditLogs).values({
      entityId: row.id,
      entityType: 'solar',
      status: 'lead_received',
      notes: `Solar survey request logged for a ${row.propertyType} property. Recommended capacity: ${row.recommendedKva ?? 'pending'}.`,
    });

    return NextResponse.json(serializeSolar(row), { status: 201 });
  } catch (err) {
    return apiError(err);
  }
}

export async function GET() {
  try {
    await requireStaff(['super_admin', 'solar_manager']);
    const db = getDb();
    const rows = await db.select().from(solarProjects).orderBy(desc(solarProjects.createdAt));
    return NextResponse.json(rows.map(serializeSolar));
  } catch (err) {
    return apiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await requireStaff(['super_admin', 'solar_manager']);
    const body = await req.json();
    if (!body.id || !body.current_status) {
      return NextResponse.json({ error: 'id and current_status are required' }, { status: 400 });
    }

    const db = getDb();
    const [row] = await db
      .update(solarProjects)
      .set({ currentStatus: body.current_status })
      .where(eq(solarProjects.id, body.id))
      .returning();

    if (!row) return NextResponse.json({ error: 'Solar project not found' }, { status: 404 });

    await db.insert(statusAuditLogs).values({
      entityId: row.id,
      entityType: 'solar',
      status: body.current_status,
      notes: `Solar project manager update: ${body.notes || 'Status changed.'}`,
      updatedBy: user.id,
    });

    return NextResponse.json(serializeSolar(row));
  } catch (err) {
    return apiError(err);
  }
}
