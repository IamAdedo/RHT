'use client';

import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Check, Layers, Pencil, RefreshCw, X } from 'lucide-react';
import StatCards from '@/components/admin/StatCards';

interface CategoryRow {
  category: string;
  count: number;
  active: number;
}

export default function AdminCategoriesPage() {
  const [rows, setRows] = useState<CategoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch('/api/admin/categories');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load categories');
      setRows(data as CategoryRow[]);
    } catch (err: any) {
      setError(err?.message || 'Could not load categories.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const totals = useMemo(
    () => ({
      listings: rows.reduce((s, r) => s + r.count, 0),
      active: rows.reduce((s, r) => s + r.active, 0),
    }),
    [rows]
  );

  const startEdit = (category: string) => {
    setEditing(category);
    setDraft(category);
    setError(null);
  };

  const saveEdit = async (from: string) => {
    const to = draft.trim();
    if (!to || to === from) {
      setEditing(null);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/categories', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ from, to }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to rename category');
      setEditing(null);
      await load();
    } catch (err: any) {
      setError(err?.message || 'Could not rename the category.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <StatCards
        items={[
          { label: 'Categories', value: String(rows.length), hint: 'distinct catalog groups', icon: Layers },
          { label: 'Listings', value: String(totals.listings), hint: 'products grouped', icon: Layers, tone: 'text-indigo-400' },
          { label: 'Active', value: String(totals.active), hint: 'visible on storefront', icon: Layers, tone: 'text-emerald-400' },
          {
            label: 'Largest Group',
            value: rows.length ? [...rows].sort((a, b) => b.count - a.count)[0].category : '—',
            hint: rows.length ? `${Math.max(...rows.map((r) => r.count))} listings` : 'no products yet',
            icon: Layers,
            tone: 'text-amber-400',
          },
        ]}
      />

      <div className="flex items-center justify-between border-b border-slate-800 pb-4">
        <h3 className="font-bold text-base text-slate-200 flex items-center gap-1.5">
          <Layers className="w-5 h-5 text-indigo-400" />
          Catalog Categories
        </h3>
        <button
          onClick={load}
          className="p-2 bg-slate-900 border border-slate-800 hover:bg-slate-800 text-slate-400 rounded-lg"
          aria-label="Reload categories"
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

      <div className="glass-panel rounded-xl border border-slate-800 overflow-hidden">
        {loading ? (
          <div className="text-center py-20 text-slate-500 text-sm">
            <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-indigo-400" />
            Loading categories...
          </div>
        ) : (
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-950/70 border-b border-slate-800 text-slate-400 font-bold uppercase tracking-wider">
                <th className="p-4">Category</th>
                <th className="p-4">Listings</th>
                <th className="p-4">Active</th>
                <th className="p-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-850 text-slate-300">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={4} className="p-10 text-center text-slate-500">
                    No products yet, so no categories exist. Add a product in Inventory.
                  </td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.category} className="hover:bg-slate-900/30 transition-colors">
                    <td className="p-4">
                      {editing === r.category ? (
                        <input
                          autoFocus
                          value={draft}
                          onChange={(e) => setDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') saveEdit(r.category);
                            if (e.key === 'Escape') setEditing(null);
                          }}
                          className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-200 text-xs focus:outline-none focus:border-indigo-500"
                        />
                      ) : (
                        <span className="font-semibold text-slate-200">{r.category}</span>
                      )}
                    </td>
                    <td className="p-4 text-slate-400">{r.count}</td>
                    <td className="p-4 text-emerald-400 font-semibold">{r.active}</td>
                    <td className="p-4">
                      <div className="flex items-center justify-end gap-1">
                        {editing === r.category ? (
                          <>
                            <button
                              onClick={() => saveEdit(r.category)}
                              disabled={saving}
                              aria-label="Save category"
                              className="p-1.5 rounded text-emerald-400 hover:bg-slate-800 disabled:opacity-50"
                            >
                              {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                            </button>
                            <button
                              onClick={() => setEditing(null)}
                              aria-label="Cancel"
                              className="p-1.5 rounded text-slate-500 hover:text-slate-300 hover:bg-slate-800"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </>
                        ) : (
                          <button
                            onClick={() => startEdit(r.category)}
                            aria-label="Rename category"
                            className="p-1.5 rounded text-slate-500 hover:text-indigo-400 hover:bg-slate-800 transition-colors"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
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
        Categories come from the products themselves. Renaming one updates every listing in it; empty
        categories disappear automatically.
      </p>
    </div>
  );
}
