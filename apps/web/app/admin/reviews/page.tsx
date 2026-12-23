'use client';

import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Check, ClipboardCheck, RefreshCw, X } from 'lucide-react';
import StatCards from '@/components/admin/StatCards';
import { formatDate, formatNaira } from '@/lib/format';

interface ChangeRequest {
  id: string;
  request_type: 'create' | 'update' | 'delete';
  product_id: string | null;
  product_title: string;
  payload: Record<string, unknown> | null;
  requested_by: string | null;
  status: string;
  reviewed_by: string | null;
  notes: string | null;
  created_at: string;
  reviewed_at: string | null;
}

const statusTone = (status: string) => {
  switch (status) {
    case 'approved':
      return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20';
    case 'rejected':
      return 'bg-rose-500/10 text-rose-400 border-rose-500/20';
    default:
      return 'bg-amber-500/10 text-amber-400 border-amber-500/20';
  }
};

const typeTone = (type: string) => {
  switch (type) {
    case 'create':
      return 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20';
    case 'update':
      return 'bg-blue-500/10 text-blue-300 border-blue-500/20';
    default:
      return 'bg-rose-500/10 text-rose-300 border-rose-500/20';
  }
};

/** One-line preview of what approving the request will do. */
function payloadSummary(row: ChangeRequest): string {
  const p = (row.payload ?? {}) as Record<string, any>;
  if (row.request_type === 'delete') return 'Delete the listing';
  if (row.request_type === 'create') {
    const bits = [p.category, p.condition?.replace(/_/g, ' '), p.price !== undefined ? formatNaira(Number(p.price)) : null]
      .filter(Boolean)
      .join(' · ');
    return `Create listing${bits ? ` · ${bits}` : ''}`;
  }
  if (p.price !== undefined) return `Change price to ${formatNaira(Number(p.price))}`;
  return Object.keys(p).length ? `Update ${Object.keys(p).join(', ')}` : 'Update listing';
}

export default function AdminReviewsPage() {
  const [rows, setRows] = useState<ChangeRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);

  const load = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch('/api/admin/change-requests');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load reviews');
      setRows(data as ChangeRequest[]);
    } catch (err: any) {
      setError(err?.message || 'Could not load reviews.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const stats = useMemo(() => {
    const pending = rows.filter((r) => r.status === 'pending').length;
    return {
      pending,
      approved: rows.filter((r) => r.status === 'approved').length,
      rejected: rows.filter((r) => r.status === 'rejected').length,
    };
  }, [rows]);

  const review = async (row: ChangeRequest, action: 'approve' | 'reject') => {
    setSavingId(row.id);
    setError(null);
    try {
      const res = await fetch('/api/admin/change-requests', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: row.id, action }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to review request');
      setRows((prev) =>
        prev.map((r) =>
          r.id === row.id
            ? { ...r, status: action === 'approve' ? 'approved' : 'rejected', reviewed_at: new Date().toISOString() }
            : r
        )
      );
    } catch (err: any) {
      setError(err?.message || 'Could not review the request.');
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <StatCards
        items={[
          { label: 'Pending Reviews', value: String(stats.pending), hint: 'need a decision', icon: ClipboardCheck, tone: 'text-amber-400' },
          { label: 'Approved', value: String(stats.approved), hint: 'changes applied', icon: Check, tone: 'text-emerald-400' },
          { label: 'Rejected', value: String(stats.rejected), hint: 'changes declined', icon: X, tone: 'text-rose-400' },
          { label: 'Total Requests', value: String(rows.length), hint: 'all time', icon: ClipboardCheck },
        ]}
      />

      <div className="flex items-center justify-between border-b border-slate-800 pb-4">
        <h3 className="font-bold text-base text-slate-200 flex items-center gap-1.5">
          <ClipboardCheck className="w-5 h-5 text-indigo-400" />
          Change Reviews
        </h3>
        <button
          onClick={load}
          className="p-2 bg-slate-900 border border-slate-800 hover:bg-slate-800 text-slate-400 rounded-lg"
          aria-label="Reload reviews"
        >
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {error}
        </div>
      )}

      <div className="glass-panel rounded-xl border border-slate-800 overflow-x-auto">
        {loading ? (
          <div className="text-center py-20 text-slate-500 text-sm">
            <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-indigo-400" />
            Loading reviews...
          </div>
        ) : (
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-950/70 border-b border-slate-800 text-slate-400 font-bold uppercase tracking-wider">
                <th className="p-4">Request</th>
                <th className="p-4">Details</th>
                <th className="p-4">Requested</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Decision</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-850 text-slate-300">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-10 text-center text-slate-500">
                    No change requests yet.
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-900/30 transition-colors">
                    <td className="p-4">
                      <span className={`inline-flex px-2 py-0.5 rounded border text-[9px] font-bold uppercase tracking-wider ${typeTone(row.request_type)}`}>
                        {row.request_type}
                      </span>
                      <span className="font-semibold text-slate-200 block mt-1">{row.product_title}</span>
                    </td>
                    <td className="p-4 text-slate-400">{payloadSummary(row)}</td>
                    <td className="p-4 text-slate-400">{formatDate(row.created_at)}</td>
                    <td className="p-4">
                      <span className={`inline-flex px-2 py-0.5 rounded border text-[9px] font-bold uppercase tracking-wider ${statusTone(row.status)}`}>
                        {row.status}
                      </span>
                    </td>
                    <td className="p-4">
                      <div className="flex items-center justify-end gap-2">
                        {row.status === 'pending' ? (
                          savingId === row.id ? (
                            <span className="flex items-center gap-1 text-[10px] text-indigo-400">
                              <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Saving...
                            </span>
                          ) : (
                            <>
                              <button
                                onClick={() => review(row, 'approve')}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/25 text-[10px] font-bold uppercase"
                              >
                                <Check className="w-3 h-3" /> Approve
                              </button>
                              <button
                                onClick={() => review(row, 'reject')}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/25 text-[10px] font-bold uppercase"
                              >
                                <X className="w-3 h-3" /> Reject
                              </button>
                            </>
                          )
                        ) : (
                          <span className="text-[10px] text-slate-500">
                            Reviewed {row.reviewed_at ? formatDate(row.reviewed_at) : ''}
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}
      </div>

      <p className="text-[11px] text-slate-500">
        Store managers can edit inventory, but their new listings, price changes and deletions wait here for a
        super admin. Approving applies the change; rejecting keeps the catalog as it is.
      </p>
    </div>
  );
}
