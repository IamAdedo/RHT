'use client';

import { useMemo, useState } from 'react';
import { RefreshCw, Search, AlertCircle } from 'lucide-react';
import { formatNaira, prettifyStatus, statusTone } from '@/lib/format';

export interface AdminOrder {
  id: string;
  tracking_number: string;
  total_amount: number;
  payment_gateway: string;
  payment_reference: string | null;
  fulfillment_type: string;
  current_status: string;
  receipt_code?: string | null;
  guest_info?: {
    name?: string;
    email?: string;
    phone?: string;
    items?: Array<{ title?: string; quantity?: number }>;
  } | null;
}

const STATUS_OPTIONS = [
  'pending_payment',
  'payment_verified',
  'processing',
  'out_for_delivery',
  'ready_for_pickup',
  'completed',
  'cancelled',
] as const;

export default function OrderTable({ initialOrders }: { initialOrders: AdminOrder[] }) {
  const [orders, setOrders] = useState<AdminOrder[]>(initialOrders);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pins, setPins] = useState<Record<string, string>>({});
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orders.filter((o) => {
      const matchesQuery =
        !q ||
        [o.tracking_number, o.guest_info?.name, o.guest_info?.email, o.guest_info?.phone]
          .join(' ')
          .toLowerCase()
          .includes(q);
      const matchesStatus = statusFilter === 'all' || o.current_status === statusFilter;
      return matchesQuery && matchesStatus;
    });
  }, [orders, query, statusFilter]);

  const handleStatusChange = async (order: AdminOrder, newStatus: string) => {
    const previous = order.current_status;
    setError(null);
    setUpdatingId(order.id);
    // Optimistic update, reverted if the API rejects the change.
    setOrders((prev) =>
      prev.map((o) => (o.id === order.id ? { ...o, current_status: newStatus } : o))
    );

    try {
      const res = await fetch('/api/orders', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: order.id, current_status: newStatus }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update order');
    } catch (err: any) {
      setOrders((prev) =>
        prev.map((o) => (o.id === order.id ? { ...o, current_status: previous } : o))
      );
      setError(err?.message || 'Could not update the order.');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleConfirmPickup = async (order: AdminOrder) => {
    const pin = (pins[order.id] ?? '').trim();
    if (!/^\d{4}$/.test(pin)) {
      setError('Enter the buyer’s 4-digit pickup PIN.');
      return;
    }
    setError(null);
    setNotice(null);
    setConfirmingId(order.id);
    try {
      const res = await fetch('/api/orders/confirm-pickup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: order.id, pin }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to confirm hand-over');
      setOrders((prev) =>
        prev.map((o) => (o.id === order.id ? { ...o, current_status: 'completed' } : o))
      );
      setPins((prev) => ({ ...prev, [order.id]: '' }));
      setNotice(`Order ${order.tracking_number} handed over and completed.`);
    } catch (err: any) {
      setError(err?.message || 'Could not confirm the hand-over.');
    } finally {
      setConfirmingId(null);
    }
  };

  return (
    <div className="glass-panel rounded-xl border border-slate-800 overflow-hidden">
      <div className="p-4 border-b border-slate-800 flex flex-col sm:flex-row gap-3 sm:items-center justify-between bg-slate-900/40">
        <div className="relative flex-1 max-w-xs">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search tracking, customer..."
            className="w-full text-xs bg-slate-950 border border-slate-800 rounded-lg py-2 pl-8 pr-3 text-slate-200 focus:outline-none focus:border-indigo-500"
          />
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2.5" />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="text-xs bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-slate-300 focus:outline-none focus:border-indigo-500"
        >
          <option value="all">All statuses</option>
          {STATUS_OPTIONS.map((s) => (
            <option key={s} value={s}>
              {prettifyStatus(s)}
            </option>
          ))}
        </select>
      </div>

      {notice && (
        <div className="flex items-center gap-2 px-4 py-2.5 text-xs text-emerald-400 bg-emerald-500/10 border-b border-emerald-500/20">
          <RefreshCw className="w-3.5 h-3.5 shrink-0" />
          {notice}
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 px-4 py-2.5 text-xs text-rose-400 bg-rose-500/10 border-b border-rose-500/20">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          {error}
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="bg-slate-950/70 border-b border-slate-800 text-slate-400 font-bold uppercase tracking-wider">
              <th className="p-4">Tracking Code</th>
              <th className="p-4">Customer Details</th>
              <th className="p-4">Amount</th>
              <th className="p-4">Payment Info</th>
              <th className="p-4">Fulfillment</th>
              <th className="p-4">Status &amp; Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-850 text-slate-300">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-10 text-center text-slate-500">
                  No orders match this view.
                </td>
              </tr>
            ) : (
              filtered.map((order) => (
                <tr key={order.id} className="hover:bg-slate-900/30 transition-colors">
                  <td className="p-4 font-mono font-bold text-slate-200">{order.tracking_number}</td>

                  <td className="p-4">
                    {order.guest_info?.name ? (
                      <div>
                        <span className="font-semibold text-slate-200 block">{order.guest_info.name}</span>
                        <span className="text-[10px] text-slate-500">
                          {order.guest_info.phone} • {order.guest_info.email}
                        </span>
                        {order.guest_info.items?.[0] && (
                          <span className="text-[10px] text-indigo-400 block mt-1">
                            Item: {order.guest_info.items[0].title} x{order.guest_info.items[0].quantity}
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="text-slate-500">Guest Checkout</span>
                    )}
                  </td>

                  <td className="p-4 font-bold text-slate-200">{formatNaira(order.total_amount)}</td>

                  <td className="p-4">
                    <span className="uppercase text-[9px] font-bold px-2 py-0.5 rounded bg-slate-950 border border-slate-800 text-slate-400 block w-fit">
                      {order.payment_gateway}
                    </span>
                    {order.payment_reference ? (
                      <span className="text-[9px] font-mono text-slate-500 block mt-1 line-clamp-1 max-w-[120px]">
                        Ref: {order.payment_reference}
                      </span>
                    ) : (
                      <span className="text-[9px] text-amber-500 font-semibold block mt-1">Unpaid</span>
                    )}
                  </td>

                  <td className="p-4 capitalize text-slate-400">{order.fulfillment_type}</td>

                  <td className="p-4">
                    {updatingId === order.id ? (
                      <span className="flex items-center gap-1 text-[10px] text-indigo-400">
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Saving...
                      </span>
                    ) : (
                      <div className="space-y-1">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded border text-[9px] font-bold uppercase tracking-wider ${statusTone(
                            order.current_status
                          )}`}
                        >
                          {prettifyStatus(order.current_status)}
                        </span>
                        <select
                          value={order.current_status}
                          onChange={(e) => handleStatusChange(order, e.target.value)}
                          className="block bg-slate-950 border border-slate-800 rounded px-2.5 py-1 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 font-medium"
                        >
                          {STATUS_OPTIONS.map((s) => (
                            <option key={s} value={s}>
                              {prettifyStatus(s)}
                            </option>
                          ))}
                        </select>

                        {order.receipt_code && order.current_status !== 'completed' && (
                          <div className="flex items-center gap-1 pt-0.5">
                            <input
                              value={pins[order.id] ?? ''}
                              onChange={(e) =>
                                setPins((prev) => ({
                                  ...prev,
                                  [order.id]: e.target.value.replace(/\D/g, '').slice(0, 4),
                                }))
                              }
                              placeholder="PIN"
                              inputMode="numeric"
                              maxLength={4}
                              className="w-16 bg-slate-950 border border-slate-800 rounded px-2 py-1 text-xs text-slate-200 tracking-widest focus:outline-none focus:border-emerald-500"
                            />
                            <button
                              onClick={() => handleConfirmPickup(order)}
                              disabled={confirmingId === order.id}
                              className="px-2 py-1 rounded bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/25 text-[10px] font-bold uppercase tracking-wider disabled:opacity-50"
                            >
                              {confirmingId === order.id ? '...' : 'Hand over'}
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
