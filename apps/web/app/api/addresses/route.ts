import { NextRequest, NextResponse } from 'next/server';
import { and, desc, eq } from 'drizzle-orm';
import { addresses, getDb } from '@riva/db';
import { requireUser } from '@/lib/session';
import { apiError, isUuid } from '@/lib/api';
import { serializeAddress } from '@/lib/serializers';

/**
 * Customer address book. Every operation is scoped to the signed-in user on
 * the server (replacing the old Supabase RLS policies).
 *
 * GET    /api/addresses           list own addresses
 * POST   /api/addresses           create
 * PATCH  /api/addresses           update ({ id, ...fields }) / set default
 * DELETE /api/addresses?id=...    remove
 */

function pickFields(body: any) {
  const fields: Record<string, unknown> = {};
  if (body.label !== undefined) fields.label = body.label || null;
  if (body.recipient_name !== undefined) fields.recipientName = body.recipient_name;
  if (body.phone_number !== undefined) fields.phoneNumber = body.phone_number;
  if (body.street !== undefined) fields.street = body.street;
  if (body.city !== undefined) fields.city = body.city;
  if (body.state !== undefined) fields.state = body.state || null;
  if (body.is_default !== undefined) fields.isDefault = body.is_default;
  return fields;
}

export async function GET() {
  try {
    const user = await requireUser();
    const db = getDb();
    const rows = await db
      .select()
      .from(addresses)
      .where(eq(addresses.customerId, user.id))
      .orderBy(desc(addresses.isDefault), desc(addresses.createdAt));
    return NextResponse.json(rows.map(serializeAddress));
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser();
    const body = await req.json();
    const fields = pickFields(body);

    if (!fields.recipientName || !fields.phoneNumber || !fields.street || !fields.city) {
      return NextResponse.json(
        { error: 'recipient_name, phone_number, street and city are required' },
        { status: 400 }
      );
    }

    const db = getDb();
    if (fields.isDefault) {
      await db.update(addresses).set({ isDefault: false }).where(eq(addresses.customerId, user.id));
    }

    const [row] = await db
      .insert(addresses)
      .values({ ...(fields as any), customerId: user.id })
      .returning();

    return NextResponse.json(serializeAddress(row), { status: 201 });
  } catch (err) {
    return apiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await requireUser();
    const body = await req.json();
    if (!isUuid(body.id)) return NextResponse.json({ error: 'A valid address id is required' }, { status: 400 });

    const fields = pickFields(body);
    if (Object.keys(fields).length === 0) {
      return NextResponse.json({ error: 'No supported fields to update' }, { status: 400 });
    }

    const db = getDb();
    if (fields.isDefault) {
      await db.update(addresses).set({ isDefault: false }).where(eq(addresses.customerId, user.id));
    }

    const [row] = await db
      .update(addresses)
      .set(fields)
      .where(and(eq(addresses.id, body.id), eq(addresses.customerId, user.id)))
      .returning();

    if (!row) return NextResponse.json({ error: 'Address not found' }, { status: 404 });
    return NextResponse.json(serializeAddress(row));
  } catch (err) {
    return apiError(err);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const user = await requireUser();
    const id = req.nextUrl.searchParams.get('id');
    if (!isUuid(id)) return NextResponse.json({ error: 'A valid address id is required' }, { status: 400 });

    const db = getDb();
    const deleted = await db
      .delete(addresses)
      .where(and(eq(addresses.id, id), eq(addresses.customerId, user.id)))
      .returning({ id: addresses.id });

    if (deleted.length === 0) return NextResponse.json({ error: 'Address not found' }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch (err) {
    return apiError(err);
  }
}
