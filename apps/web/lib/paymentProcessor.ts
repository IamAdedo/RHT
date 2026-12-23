import { and, eq, sql } from 'drizzle-orm';
import { getDb, orders, products, statusAuditLogs } from '@riva/db';
import { generatePickupPin, generateReceiptCode, signReceiptPayload } from './receipts';
import { sendMail, mailSubject } from './email';

/**
 * Fulfill a verified payment: mark the order paid, write the audit trail and
 * decrement stock for every item. Called from the Paystack/Monnify webhooks.
 *
 * Idempotent and race-safe: the status transition is a single conditional
 * UPDATE, so only the webhook that actually flips `pending_payment` proceeds.
 */
export async function processSuccessfulPayment(
  trackingNumber: string,
  paymentReference: string,
  paidAmount?: number
) {
  console.log(`Processing payment for order ${trackingNumber} with ref ${paymentReference}`);
  const db = getDb();

  const [order] = await db
    .select()
    .from(orders)
    .where(eq(orders.trackingNumber, trackingNumber))
    .limit(1);

  if (!order) {
    console.error(`Order with tracking number ${trackingNumber} not found`);
    throw new Error(`Order ${trackingNumber} not found`);
  }

  // Defense in depth: the gateway-reported amount must match the order total.
  if (typeof paidAmount === 'number' && Number.isFinite(paidAmount)) {
    const expected = Number(order.totalAmount);
    if (Math.abs(paidAmount - expected) > 1) {
      console.error(
        `Amount mismatch for ${trackingNumber}: paid ${paidAmount}, expected ${expected}`
      );
      return { success: false, message: `Amount mismatch: paid ${paidAmount}, expected ${expected}` };
    }
  } else {
    console.warn(`No paid amount supplied for ${trackingNumber}; settling on signature alone.`);
  }

  if (order.currentStatus !== 'pending_payment') {
    console.log(`Order ${trackingNumber} already processed. Current status: ${order.currentStatus}`);
    return { success: true, message: 'Already processed' };
  }

  // Atomic guard: only transition if still pending_payment. The same UPDATE
  // mints the signed receipt, pickup PIN and settlement timestamp.
  const receiptCode = generateReceiptCode();
  const pickupPin = generatePickupPin();
  const paidAt = new Date();
  const receiptHash = signReceiptPayload({
    trackingNumber,
    totalAmount: order.totalAmount,
    paymentReference,
    paidAt,
    receiptCode,
  });

  const [updated] = await db
    .update(orders)
    .set({
      currentStatus: 'payment_verified',
      paymentReference,
      receiptCode,
      pickupPin,
      paidAt,
      receiptHash,
    })
    .where(and(eq(orders.id, order.id), eq(orders.currentStatus, 'pending_payment')))
    .returning({ id: orders.id });

  if (!updated) {
    return { success: true, message: 'Already processed' };
  }

  await db.insert(statusAuditLogs).values({
    entityId: order.id,
    entityType: 'order',
    status: 'payment_verified',
    notes: `Payment verified via webhook gateway. Reference: ${paymentReference}. Receipt ${receiptCode} sealed; pickup PIN issued.`,
  });

  // Email the receipt (best effort: a mail failure never blocks fulfillment).
  const guestEmail = (order.guestInfo as { email?: string } | null)?.email;
  if (guestEmail) {
    const base = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';
    await sendMail({
      to: guestEmail,
      subject: mailSubject('Payment Receipt', `${receiptCode} confirmed`),
      html: `
        <div style="font-family:system-ui,sans-serif;max-width:520px;margin:0 auto;color:#0f172a">
          <h2>Payment received</h2>
          <p>We've verified your payment for order <strong>${trackingNumber}</strong>.</p>
          <p>Your pickup PIN is <strong style="font-size:20px;letter-spacing:6px">${pickupPin}</strong>.
             Give it to our staff only when you receive your item.</p>
          <p><a href="${base}/receipt/${receiptCode}" style="display:inline-block;background:#6366f1;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none">View your receipt</a></p>
          <p style="color:#64748b;font-size:12px">Receipt ${receiptCode} · RIVA HNTR Technologies, Ilorin</p>
        </div>`,
      text: `Payment received for ${trackingNumber}. Pickup PIN: ${pickupPin}. Receipt: ${base}/receipt/${receiptCode}`,
    });
  }

  // Decrement inventory for each item (atomic SQL, clamped at zero).
  const guestInfo = order.guestInfo as { items?: Array<{ id?: string; quantity?: number }> } | null;
  const items = guestInfo?.items ?? [];
  for (const item of items) {
    if (!item.id || !item.quantity) continue;
    try {
      await db
        .update(products)
        .set({ stockQuantity: sql`greatest(0, ${products.stockQuantity} - ${item.quantity})` })
        .where(eq(products.id, item.id));
    } catch (err) {
      // Mock/demo cart items may carry non-UUID ids; never fail fulfillment for that.
      console.error(`Failed to decrement stock for product ${item.id}:`, err);
    }
  }

  return { success: true, message: 'Fulfillment completed' };
}
