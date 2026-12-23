import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { abandonedCarts, getDb } from '@riva/db';
import { requireUser } from '@/lib/session';
import { apiError } from '@/lib/api';

/**
 * POST /api/cart/sync  (signed-in shoppers)
 * Mirrors the browser cart into Neon so the scheduled job can email a reminder.
 * An empty cart removes the record; a changed cart re-arms the reminder.
 */
export async function POST(req: NextRequest) {
  try {
    const user = await requireUser();
    const body = await req.json();

    const items = Array.isArray(body.items) ? body.items : [];
    const total = Number(body.total ?? 0);
    const db = getDb();

    if (items.length === 0) {
      await db.delete(abandonedCarts).where(eq(abandonedCarts.userId, user.id));
      return NextResponse.json({ synced: false });
    }

    const [row] = await db
      .insert(abandonedCarts)
      .values({
        userId: user.id,
        email: user.email,
        items,
        totalAmount: String(Number.isFinite(total) ? total : 0),
      })
      .onConflictDoUpdate({
        target: abandonedCarts.userId,
        set: {
          email: user.email,
          items,
          totalAmount: String(Number.isFinite(total) ? total : 0),
          updatedAt: new Date(),
          // A new cart change re-arms the reminder for a later run.
          notifiedAt: null,
        },
      })
      .returning({ id: abandonedCarts.id });

    return NextResponse.json({ synced: true, id: row.id });
  } catch (err) {
    return apiError(err);
  }
}
