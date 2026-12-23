import { createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';

/**
 * Signed receipts and hand-over PINs for settled orders.
 *
 * When a verified payment webhook settles an order, we mint a receipt code, a
 * 4-digit pickup PIN and an HMAC-SHA256 seal over the immutable settlement
 * facts. Anyone holding the receipt link can verify the seal; staff must enter
 * the buyer's PIN before the order is marked completed.
 *
 * Core idea adapted from YoSell's receipt/payments module, rewritten for the
 * RIVA HNTR order model.
 */

const receiptSecret = () =>
  process.env.RECEIPT_SECRET || process.env.BETTER_AUTH_SECRET || 'riva-hntr-dev-receipt-secret';

export function generateReceiptCode(): string {
  return `RC-${randomBytes(6).toString('hex').toUpperCase()}`;
}

/** 4-digit PIN, always 1000-9999 so it is never confused with a padded code. */
export function generatePickupPin(): string {
  return String(randomInt(1000, 10000));
}

export interface ReceiptFacts {
  trackingNumber: string;
  totalAmount: string | number;
  paymentReference: string | null;
  paidAt: Date | string | null;
  receiptCode: string;
}

/** Stable string that the seal covers, in a fixed field order. */
export function buildCanonicalReceiptString(facts: ReceiptFacts): string {
  const paidAt =
    facts.paidAt instanceof Date ? facts.paidAt.toISOString() : facts.paidAt ?? '';
  return [
    facts.receiptCode,
    facts.trackingNumber,
    Number(facts.totalAmount).toFixed(2),
    facts.paymentReference ?? '',
    paidAt,
  ].join('|');
}

export function signReceiptPayload(facts: ReceiptFacts): string {
  return createHmac('sha256', receiptSecret())
    .update(buildCanonicalReceiptString(facts))
    .digest('hex');
}

export interface ReceiptVerification {
  valid: boolean;
  expectedHash: string;
  actualHash: string | null;
  reason: string;
}

/**
 * Recompute the seal and compare in constant time. Pass `claimedTotal` to
 * detect a tampered amount (the receipt page supports `?amount=` for that).
 */
export function verifyReceiptSignature(
  order: {
    receiptHash: string | null;
    receiptCode: string | null;
    trackingNumber: string;
    totalAmount: string | number;
    paymentReference: string | null;
    paidAt: Date | null;
  },
  claimedTotal?: number
): ReceiptVerification {
  if (!order.receiptHash || !order.receiptCode || !order.paidAt || !order.paymentReference) {
    return {
      valid: false,
      expectedHash: '',
      actualHash: order.receiptHash,
      reason: 'This order has not been settled by a verified payment yet.',
    };
  }

  const totalToCheck = typeof claimedTotal === 'number' ? claimedTotal : order.totalAmount;
  const expectedHash = signReceiptPayload({
    trackingNumber: order.trackingNumber,
    totalAmount: totalToCheck,
    paymentReference: order.paymentReference,
    paidAt: order.paidAt,
    receiptCode: order.receiptCode,
  });

  const a = Buffer.from(expectedHash, 'hex');
  const b = Buffer.from(order.receiptHash, 'hex');
  const valid = a.length === b.length && timingSafeEqual(a, b);

  return {
    valid,
    expectedHash,
    actualHash: order.receiptHash,
    reason: valid
      ? 'The HMAC-SHA256 seal matches the settled amount and payment reference.'
      : `TAMPER ALERT: the seal for ₦${totalToCheck.toLocaleString('en-NG')} does not match this receipt.`,
  };
}

/** Constant-time comparison for the 4-digit pickup PIN. */
export function pinMatches(submitted: string, stored: string | null): boolean {
  if (!stored || !/^\d{4}$/.test(submitted)) return false;
  const a = Buffer.from(submitted);
  const b = Buffer.from(stored);
  return a.length === b.length && timingSafeEqual(a, b);
}
