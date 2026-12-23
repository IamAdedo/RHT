'use client';

import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, RefreshCw, Repeat, Search } from 'lucide-react';
import StatCards from '@/components/admin/StatCards';
import { formatDate, formatNaira } from '@/lib/format';

interface TradeInRow {
  id: string;
  reference: string;
  contact_name: string | null;
  contact_phone: string | null;
  contact_email: string | null;
  device_model_name: string;
  storage_gb: number;
  battery_health: number | null;
  trade_in_value: number;
  cash_offer: number | null;
  status: string;
  notes: string | null;
  created_at: string;
}

const STATUSES = ['pending', 'offered', 'accepted', 'rejected'] as const;

const statusTone = (status: string) => {
  switch (status) {
    case 'accepted':
      return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20';
    case 'offered':
      return 'bg-blue-500/10 text-blue-400 border-blue-500/20';
    case 'rejected':
      return 'bg-rose-500/10 text-rose-400 border-rose-500/20';
    default:
      return 'bg-amber-500/10 text-amber-400 border-amber-500/20';
  }
};

export default function AdminTradeInsPage() {
  const [rows, setRows] = useState<TradeInRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [savingId, setSavingId] = useState<string | null>(null);

  const load = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch('/api/trade-in');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load trade-ins');
      setRows(data as TradeInRow[]);
    } catch (err: any) {
      setError(err?.message || 'Could not load trade-ins.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const stats = useMemo(() => {
    const pending = rows.filter((r) => r.status === 'pending').length;
    const accepted = rows.filter((r) => r.status === 'accepted');
    const offered = rows.reduce((s, r) => s + r.trade_in_value, 0);
    return {
      pending,
      acceptedCount: accepted.length,
      acceptedValue: accepted.reduce((s, r) => s + r.trade_in_value, 0),
      offered,
    };
  }, [rows]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) =>
      [r.reference, r.contact_name, r.contact_phone, r.contact_email, r.device_model_name, r.status]
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [rows, search]);

  const changeStatus = async (row: TradeInRow, status: string) => {
    setSavingId(row.id);
    setError(null);
    try {
      const res = await fetch('/api/trade-in', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: row.id, status }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update trade-in');
      setRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, status } : r)));
    } catch (err: any) {
      setError(err?.message || 'Could not update the trade-in.');
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <StatCards
        items={[
          { label: 'Trade-Ins', value: String(rows.length), hint: 'all submissions', icon: Repeat },
          { label: 'Pending', value: String(stats.pending), hint: 'awaiting review', icon: AlertCircle, tone: 'text-amber-400' },
          { label: 'Accepted', value: String(stats.acceptedCount), hint: `${formatNaira(stats.acceptedValue)} committed`, icon: Repeat, tone: 'text-emerald-400' },
          { label: 'Offered Value', value: formatNaira(stats.offered), hint: 'sum of estimates', icon: Repeat, tone: 'text-indigo-400' },
        ]}
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <h3 className="font-bold text-base text-slate-200 flex items-center gap-1.5">
          <Repeat className="w-5 h-5 text-indigo-400" />
          Trade-In Pipeline
        </h3>
        <div className="flex items-center gap-2">
          <div className="relative">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search trade-ins..."
              className="text-xs bg-slate-950 border border-slate-800 rounded-lg py-2 pl-8 pr-3 text-slate-200 focus:outline-none focus:border-indigo-500 w-48"
            />
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2.5" />
          </div>
          <button
            onClick={load}
            className="p-2 bg-slate-900 border border-slate-800 hover:bg-slate-800 text-slate-400 rounded-lg"
            aria-label="Reload trade-ins"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {error}
        </div>
      )}

      <div className="glass-panel rounded-xl border border-slate-800 overflow-hidden">
        {loading ? (
          <div className="text-center py-20 text-slate-500 text-sm">
            <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-indigo-400" />
            Loading trade-ins...
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-950/70 border-b border-slate-800 text-slate-400 font-bold uppercase tracking-wider">
                  <th className="p-4">Reference</th>
                  <th className="p-4">Customer</th>
                  <th className="p-4">Device</th>
                  <th className="p-4">Trade-In / Cash</th>
                  <th className="p-4">Status</th>
                  <th className="p-4">Submitted</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-850 text-slate-300">
                {visible.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-10 text-center text-slate-500">
                      No trade-in submissions yet.
                    </td>
                  </tr>
                ) : (
                  visible.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-900/30 transition-colors">
                      <td className="p-4 font-mono font-bold text-slate-200">{row.reference}</td>
                      <td className="p-4">
                        <span className="font-semibold text-slate-200 block">{row.contact_name || 'Guest'}</span>
                        <span className="text-[10px] text-slate-500">
                          {row.contact_phone} {row.contact_email ? `• ${row.contact_email}` : ''}
                        </span>
                      </td>
                      <td className="p-4">
                        <span className="text-slate-200">{row.device_model_name}</span>
                        <span className="text-[10px] text-slate-500 block">
                          {row.storage_gb}GB
                          {row.battery_health !== null ? ` • battery ${row.battery_health}%` : ' • battery unknown'}
                        </span>
                      </td>
                      <td className="p-4">
                        <span className="font-bold text-emerald-400 block">{formatNaira(row.trade_in_value)}</span>
                        <span className="text-[10px] text-slate-500">
                          cash: {row.cash_offer !== null ? formatNaira(row.cash_offer) : '—'}
                        </span>
                      </td>
                      <td className="p-4">
                        {savingId === row.id ? (
                          <span className="flex items-center gap-1 text-[10px] text-indigo-400">
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Saving...
                          </span>
                        ) : (
                          <div className="space-y-1">
                            <span className={`inline-flex px-2 py-0.5 rounded border text-[9px] font-bold uppercase tracking-wider ${statusTone(row.status)}`}>
                              {row.status}
                            </span>
                            <select
                              value={row.status}
                              onChange={(e) => changeStatus(row, e.target.value)}
                              className="block bg-slate-950 border border-slate-800 rounded px-2 py-1 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                            >
                              {STATUSES.map((s) => (
                                <option key={s} value={s}>
                                  {s}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}
                      </td>
                      <td className="p-4 text-slate-400">{formatDate(row.created_at)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
