'use client';

import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, RefreshCw, ShieldCheck, Users } from 'lucide-react';
import { formatDate } from '@/lib/format';
import StatCards from '@/components/admin/StatCards';

interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: string;
  createdAt: string;
}

const ROLES = ['super_admin', 'sales_manager', 'repair_tech', 'solar_manager', 'customer'] as const;

const roleTone = (role: string) => {
  switch (role) {
    case 'super_admin':
      return 'bg-fuchsia-500/10 text-fuchsia-300 border-fuchsia-500/25';
    case 'sales_manager':
      return 'bg-blue-500/10 text-blue-300 border-blue-500/25';
    case 'repair_tech':
      return 'bg-emerald-500/10 text-emerald-300 border-emerald-500/25';
    case 'solar_manager':
      return 'bg-amber-500/10 text-amber-300 border-amber-500/25';
    default:
      return 'bg-slate-800 text-slate-300 border-slate-700';
  }
};

export default function AdminUsersPage() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);

  const load = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch('/api/admin/users');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load users');
      setUsers(data as AdminUser[]);
    } catch (err: any) {
      setError(err?.message || 'Could not load users.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const stats = useMemo(() => {
    const by = (r: string) => users.filter((u) => u.role === r).length;
    return {
      staff: users.filter((u) => u.role !== 'customer').length,
      admins: by('super_admin'),
      customers: by('customer'),
    };
  }, [users]);

  const changeRole = async (target: AdminUser, role: string) => {
    if (target.role === role) return;
    setSavingId(target.id);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'set_role', userId: target.id, role }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update role');
      setUsers((prev) => prev.map((u) => (u.id === target.id ? { ...u, role } : u)));
      setNotice(`${target.email} is now ${role.replace(/_/g, ' ')}.`);
    } catch (err: any) {
      setError(err?.message || 'Could not update the role.');
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <StatCards
        items={[
          { label: 'Accounts', value: String(users.length), hint: 'registered users', icon: Users },
          { label: 'Staff', value: String(stats.staff), hint: 'non-customer roles', icon: ShieldCheck, tone: 'text-emerald-400' },
          { label: 'Super Admins', value: String(stats.admins), hint: 'full access', icon: ShieldCheck, tone: 'text-fuchsia-400' },
          { label: 'Customers', value: String(stats.customers), hint: 'store account holders', icon: Users, tone: 'text-slate-300' },
        ]}
      />

      <div className="flex items-center justify-between border-b border-slate-800 pb-4">
        <h3 className="font-bold text-base text-slate-200 flex items-center gap-1.5">
          <Users className="w-5 h-5 text-indigo-400" />
          User &amp; Role Management
        </h3>
        <button
          onClick={load}
          className="p-2 bg-slate-900 border border-slate-800 hover:bg-slate-800 text-slate-400 rounded-lg"
          aria-label="Reload users"
        >
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      {notice && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {notice}
        </div>
      )}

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
            Loading accounts...
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-950/70 border-b border-slate-800 text-slate-400 font-bold uppercase tracking-wider">
                  <th className="p-4">User</th>
                  <th className="p-4">Joined</th>
                  <th className="p-4">Current Role</th>
                  <th className="p-4">Assign Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-850 text-slate-300">
                {users.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="p-10 text-center text-slate-500">No accounts found.</td>
                  </tr>
                ) : (
                  users.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-900/30 transition-colors">
                      <td className="p-4">
                        <span className="font-semibold text-slate-200 block">{u.name || 'Unnamed'}</span>
                        <span className="text-[10px] text-slate-500">{u.email}</span>
                      </td>
                      <td className="p-4 text-slate-400">{formatDate(u.createdAt)}</td>
                      <td className="p-4">
                        <span className={`inline-flex px-2 py-0.5 rounded border text-[9px] font-bold uppercase tracking-wider ${roleTone(u.role)}`}>
                          {u.role.replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td className="p-4">
                        {savingId === u.id ? (
                          <span className="flex items-center gap-1 text-[10px] text-indigo-400">
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Saving...
                          </span>
                        ) : (
                          <select
                            value={u.role}
                            onChange={(e) => changeRole(u, e.target.value)}
                            className="bg-slate-950 border border-slate-800 rounded px-2.5 py-1 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                          >
                            {ROLES.map((r) => (
                              <option key={r} value={r}>
                                {r.replace(/_/g, ' ')}
                              </option>
                            ))}
                          </select>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <p className="text-[11px] text-slate-500">
        Changes take effect on the user&apos;s next request. Only a <span className="text-slate-300 font-semibold">super admin</span> can
        manage roles, and nobody can remove their own super admin role.
      </p>
    </div>
  );
}
