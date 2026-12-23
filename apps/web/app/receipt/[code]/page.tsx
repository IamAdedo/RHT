import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { BadgeCheck, KeyRound, Receipt, ShieldAlert } from 'lucide-react';
import { getDb, orders } from '@riva/db';
import { verifyReceiptSignature } from '@/lib/receipts';
import { formatDate, formatNaira, prettifyStatus, statusTone } from '@/lib/format';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Payment Receipt',
  robots: { index: false, follow: false },
};

export default async function ReceiptPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ amount?: string }>;
}) {
  const { code } = await params;
  const { amount } = await searchParams;

  const db = getDb();
  const [order] = await db.select().from(orders).where(eq(orders.receiptCode, code)).limit(1);
  if (!order) notFound();

  const verification = verifyReceiptSignature(order, amount ? Number(amount) : undefined);

  return (
    <div className="max-w-xl mx-auto px-4 py-16 sm:px-6">
      <div className="glass-panel rounded-2xl border border-slate-800 overflow-hidden">
        <div className="p-6 border-b border-slate-800 bg-slate-900/50 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Receipt className="w-5 h-5 text-indigo-400" />
            <span className="font-bold text-slate-200">RIVA HNTR Payment Receipt</span>
          </div>
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-500">Official</span>
        </div>

        <div className="p-6 space-y-5">
          <div
            className={`flex items-start gap-3 p-4 rounded-xl border text-sm ${
              verification.valid
                ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'
                : 'bg-rose-500/10 border-rose-500/20 text-rose-300'
            }`}
          >
            {verification.valid ? <BadgeCheck className="w-5 h-5 shrink-0" /> : <ShieldAlert className="w-5 h-5 shrink-0" />}
            <div>
              <p className="font-bold">{verification.valid ? 'Cryptographically verified' : 'Seal mismatch'}</p>
              <p className="text-xs opacity-90 mt-0.5">{verification.reason}</p>
            </div>
          </div>

          <dl className="space-y-3 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500">Receipt code</dt>
              <dd className="font-mono font-bold text-slate-200">{order.receiptCode}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500">Order</dt>
              <dd className="font-mono font-bold text-slate-200">{order.trackingNumber}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500">Amount paid</dt>
              <dd className="font-extrabold text-indigo-400">{formatNaira(Number(order.totalAmount))}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500">Status</dt>
              <dd>
                <span className={`inline-flex px-2 py-0.5 rounded border text-[10px] font-bold uppercase tracking-wider ${statusTone(order.currentStatus)}`}>
                  {prettifyStatus(order.currentStatus)}
                </span>
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500">Settled</dt>
              <dd className="text-slate-300">{formatDate(order.paidAt)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500">Payment gateway</dt>
              <dd className="uppercase text-slate-300 text-xs font-semibold">{order.paymentGateway}</dd>
            </div>
          </dl>

          {order.pickupPin && (
            <div className="p-4 rounded-xl bg-slate-950 border border-indigo-500/20 text-center">
              <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider flex items-center justify-center gap-1">
                <KeyRound className="w-3 h-3" />
                Pickup PIN
              </span>
              <span className="text-3xl font-mono font-extrabold tracking-[0.4em] text-indigo-300 block mt-1">
                {order.pickupPin}
              </span>
              <p className="text-[10px] text-slate-500 mt-1">
                Give this PIN to the staff member only when you receive your item.
              </p>
            </div>
          )}

          <div className="text-[10px] text-slate-600 font-mono break-all border-t border-slate-800 pt-3">
            SHA-256 HMAC seal: {order.receiptHash}
          </div>
        </div>

        <div className="p-4 border-t border-slate-800 bg-slate-900/40 flex items-center justify-between text-xs">
          <Link href={`/track?id=${encodeURIComponent(order.trackingNumber)}`} className="text-indigo-400 hover:underline font-semibold">
            Track this order
          </Link>
          <span className="text-slate-600">rivahntr.com</span>
        </div>
      </div>
    </div>
  );
}
