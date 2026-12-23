import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb, orders } from '@riva/db';
import { apiError } from '@/lib/api';
import { verifyReceiptSignature } from '@/lib/receipts';

/**
 * GET /api/receipts/:code[?amount=...]
 * Looks a settled order up by its sealed receipt code and re-verifies the
 * HMAC. Passing `amount` simulates a tampered figure and should fail.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  try {
    const { code } = await params;
    const db = getDb();
    const [order] = await db.select().from(orders).where(eq(orders.receiptCode, code)).limit(1);

    if (!order) return NextResponse.json({ error: 'Receipt not found' }, { status: 404 });

    const claimed = req.nextUrl.searchParams.get('amount');
    const verification = verifyReceiptSignature(order, claimed ? Number(claimed) : undefined);

    return NextResponse.json({
      receipt: {
        receipt_code: order.receiptCode,
        tracking_number: order.trackingNumber,
        total_amount: Number(order.totalAmount),
        status: order.currentStatus,
        paid_at: order.paidAt,
        pickup_pin: order.pickupPin,
        payment_gateway: order.paymentGateway,
      },
      verification,
    });
  } catch (err) {
    return apiError(err);
  }
}
