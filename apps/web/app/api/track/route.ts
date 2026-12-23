import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb, orders, repairTickets, solarProjects, statusAuditLogs } from '@riva/db';
import { serializeAuditLog, serializeOrder, serializeRepair, serializeSolar } from '@/lib/serializers';

/**
 * GET /api/track?id=ORD-...&phone=...
 * Universal lookup across orders, repairs and solar projects. The phone number
 * stored in `guest_info` must match before any details are returned.
 */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const trackingId = searchParams.get('id')?.trim();
    const phone = searchParams.get('phone')?.trim();

    if (!trackingId || !phone) {
      return NextResponse.json({ error: 'Tracking ID and Phone Number are required' }, { status: 400 });
    }

    const db = getDb();
    let entityType: 'order' | 'repair' | 'solar';
    let record: ReturnType<typeof serializeOrder | typeof serializeRepair | typeof serializeSolar> | null = null;

    if (trackingId.startsWith('ORD-')) {
      entityType = 'order';
      const [row] = await db.select().from(orders).where(eq(orders.trackingNumber, trackingId)).limit(1);
      if (row) record = serializeOrder(row);
    } else if (trackingId.startsWith('REP-')) {
      entityType = 'repair';
      const [row] = await db.select().from(repairTickets).where(eq(repairTickets.ticketNumber, trackingId)).limit(1);
      if (row) record = serializeRepair(row);
    } else if (trackingId.startsWith('SOL-')) {
      entityType = 'solar';
      const [row] = await db.select().from(solarProjects).where(eq(solarProjects.projectNumber, trackingId)).limit(1);
      if (row) record = serializeSolar(row);
    } else {
      return NextResponse.json(
        { error: 'Invalid Tracking ID format. Must start with ORD-, REP-, or SOL-' },
        { status: 400 }
      );
    }

    if (!record) {
      console.warn(`Tracking lookup failed for ID ${trackingId}`);
      return NextResponse.json({ error: 'Record not found. Check your Ticket ID.' }, { status: 404 });
    }

    // Verify the phone number inside guest_info (last 10 digits compared).
    const guestInfo = (record.guest_info as { phone?: string } | null) || {};
    const recordedPhone = guestInfo.phone || '';
    const cleanPhone = (p: string) => p.replace(/[^0-9]/g, '').slice(-10);

    if (!recordedPhone || cleanPhone(recordedPhone) !== cleanPhone(phone)) {
      console.warn(`Phone number verification failed for tracking ID ${trackingId}.`);
      return NextResponse.json({ error: 'Unauthorized. Phone number does not match this tracking ID.' }, { status: 401 });
    }

    const logs = await db
      .select()
      .from(statusAuditLogs)
      .where(eq(statusAuditLogs.entityId, record.id as string))
      .orderBy(statusAuditLogs.createdAt);

    return NextResponse.json({
      success: true,
      entityType,
      entity: record,
      timeline: logs.map(serializeAuditLog),
    });
  } catch (err: any) {
    console.error('Tracking API internal error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
