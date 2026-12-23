'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  Check,
  ClipboardList,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import StatCards from '@/components/admin/StatCards';
import { formatDate, formatNaira } from '@/lib/format';

interface SolarProject {
  id: string;
  project_number: string;
  property_type: string;
  power_load_appliances: any;
  recommended_kva: string | null;
  current_status: string;
  created_at: string;
  guest_info?: {
    name?: string;
    phone?: string;
    email?: string;
    delivery_address?: string;
  } | null;
}

const STATUSES = [
  'lead_received',
  'site_survey_scheduled',
  'quote_sent',
  'deposit_paid',
  'installation_in_progress',
  'commissioned',
] as const;

const MOCK_SOLAR_PROJECTS: SolarProject[] = [
  {
    id: 's1',
    project_number: 'SOL-2026-0591',
    property_type: 'Residential',
    power_load_appliances: [
      { name: 'TV', wattage: 120, quantity: 1 },
      { name: 'AC', wattage: 1500, quantity: 1 },
    ],
    recommended_kva: '5 KVA',
    current_status: 'lead_received',
    created_at: '2026-08-11T11:00:00Z',
    guest_info: { name: 'Kunle Awosika', phone: '08139281029', email: 'kunle@yahoo.com', delivery_address: '15 Ahmadu Bello Way, GRA, Ilorin' },
  },
];

const formatStatus = (status: string) => status.replace(/_/g, ' ').toUpperCase();

const inputClass =
  'w-full text-xs bg-slate-900 border border-slate-800 rounded-lg p-2.5 text-slate-200 focus:outline-none focus:border-amber-500 transition-colors';

const EMPTY_FORM = {
  name: '',
  phone: '',
  email: '',
  address: '',
  propertyType: 'Residential',
  kva: '',
  status: 'lead_received',
  notes: '',
};

export default function AdminSolar() {
  const [projects, setProjects] = useState<SolarProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SolarProject | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const loadProjects = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch('/api/solar');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load solar leads');
      setProjects(data.length > 0 ? (data as SolarProject[]) : MOCK_SOLAR_PROJECTS);
    } catch (err: any) {
      console.warn('Unable to query solar leads. Loading fallbacks.', err);
      setProjects(MOCK_SOLAR_PROJECTS);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProjects();
  }, []);

  const stats = useMemo(() => {
    const leads = projects.filter((p) => p.current_status === 'lead_received').length;
    const surveys = projects.filter((p) => p.current_status === 'site_survey_scheduled').length;
    const commissioned = projects.filter((p) => p.current_status === 'commissioned').length;
    return { leads, surveys, commissioned };
  }, [projects]);

  const visibleProjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter((p) =>
      [p.project_number, p.property_type, p.recommended_kva, p.guest_info?.name, p.guest_info?.phone, p.guest_info?.email, p.current_status]
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [projects, search]);

  const openNew = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
    setError(null);
  };

  const openEdit = (project: SolarProject) => {
    setEditing(project);
    setForm({
      name: project.guest_info?.name ?? '',
      phone: project.guest_info?.phone ?? '',
      email: project.guest_info?.email ?? '',
      address: project.guest_info?.delivery_address ?? '',
      propertyType: project.property_type,
      kva: project.recommended_kva ?? '',
      status: project.current_status,
      notes: '',
    });
    setModalOpen(true);
    setError(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const guestInfo = {
        name: form.name,
        phone: form.phone,
        email: form.email,
        delivery_address: form.address,
      };
      const res = editing
        ? await fetch('/api/solar', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              id: editing.id,
              property_type: form.propertyType,
              recommended_kva: form.kva || null,
              current_status: form.status,
              guest_info: guestInfo,
              notes: form.notes || 'Details updated from the solar console.',
            }),
          })
        : await fetch('/api/solar', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              property_type: form.propertyType,
              power_load_appliances: [],
              recommended_kva: form.kva || null,
              current_status: form.status,
              guest_info: guestInfo,
            }),
          });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save the project');

      if (editing) {
        setProjects((prev) => prev.map((p) => (p.id === editing.id ? { ...p, ...(data as SolarProject) } : p)));
      } else {
        setProjects((prev) => [data as SolarProject, ...prev]);
      }
      setModalOpen(false);
    } catch (err: any) {
      setError(err?.message || 'Could not save the project.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (project: SolarProject) => {
    if (!confirm(`Delete solar project ${project.project_number}? This cannot be undone.`)) return;
    setError(null);
    try {
      const res = await fetch(`/api/solar?id=${encodeURIComponent(project.id)}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete project');
      setProjects((prev) => prev.filter((p) => p.id !== project.id));
    } catch (err: any) {
      setError(err?.message || 'Could not delete the project.');
    }
  };

  return (
    <div className="space-y-6">
      <StatCards
        items={[
          { label: 'Solar Leads', value: String(projects.length), hint: `${stats.leads} new`, icon: Sun, tone: 'text-amber-400' },
          { label: 'Surveys Scheduled', value: String(stats.surveys), hint: 'site visits pending', icon: Calendar, tone: 'text-blue-400' },
          { label: 'Commissioned', value: String(stats.commissioned), hint: 'installed & live', icon: Check, tone: 'text-emerald-400' },
          { label: 'Pipeline Value', value: `${projects.filter((p) => p.recommended_kva).length} sized`, hint: 'projects with capacity', icon: ClipboardList, tone: 'text-indigo-400' },
        ]}
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <h3 className="font-bold text-base text-slate-200 flex items-center gap-1.5">
          <Sun className="w-5 h-5 text-amber-400" />
          Solar Engineering Lead Pipeline
        </h3>
        <div className="flex items-center gap-2">
          <div className="relative">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search leads..."
              className="text-xs bg-slate-950 border border-slate-800 rounded-lg py-2 pl-8 pr-3 text-slate-200 focus:outline-none focus:border-amber-500 w-44"
            />
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2.5" />
          </div>
          <button
            onClick={openNew}
            className="px-3.5 py-2 bg-amber-500 hover:bg-amber-600 text-slate-950 rounded-lg text-xs font-bold flex items-center gap-1"
          >
            <Plus className="w-4 h-4" /> New lead
          </button>
          <button
            onClick={loadProjects}
            className="p-2 bg-slate-900 border border-slate-800 hover:bg-slate-800 text-slate-400 rounded-lg"
            aria-label="Reload"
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

      <div className="glass-panel rounded-xl border border-slate-800 overflow-x-auto">
        {loading ? (
          <div className="text-center py-20 text-slate-500">
            <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-amber-400" />
            Loading lead pipeline...
          </div>
        ) : (
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-950/70 border-b border-slate-800 text-slate-400 font-bold uppercase tracking-wider">
                <th className="p-4">Project ID</th>
                <th className="p-4">Customer Details</th>
                <th className="p-4">Property</th>
                <th className="p-4">Calculated Setup</th>
                <th className="p-4">Current Status</th>
                <th className="p-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-850 text-slate-300">
              {visibleProjects.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-10 text-center text-slate-500">
                    No solar leads match this view.
                  </td>
                </tr>
              ) : (
                visibleProjects.map((project) => (
                  <tr key={project.id} className="hover:bg-slate-900/30 transition-colors">
                    <td className="p-4 font-mono font-bold text-slate-250">{project.project_number}</td>

                    <td className="p-4">
                      {project.guest_info?.name ? (
                        <div className="space-y-0.5">
                          <span className="font-bold text-slate-200 block">{project.guest_info.name}</span>
                          <span className="text-[10px] text-slate-500">
                            {project.guest_info.phone} {project.guest_info.email ? `• ${project.guest_info.email}` : ''}
                          </span>
                          <span className="text-[9px] text-slate-500 block max-w-xs truncate">
                            {project.guest_info.delivery_address}
                          </span>
                        </div>
                      ) : (
                        <span className="text-slate-500">No profile info</span>
                      )}
                    </td>

                    <td className="p-4 capitalize">{project.property_type}</td>

                    <td className="p-4">
                      <span className="px-2 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20 font-bold uppercase text-[10px]">
                        {project.recommended_kva || 'Unknown'}
                      </span>
                      {Array.isArray(project.power_load_appliances) && project.power_load_appliances.length > 0 && (
                        <span className="text-[9px] text-slate-500 block mt-1">
                          {project.power_load_appliances.length} items registered
                        </span>
                      )}
                    </td>

                    <td className="p-4 font-bold text-slate-350">
                      <span className="inline-flex items-center px-2 py-0.5 rounded bg-slate-900 text-indigo-400 border border-slate-800 text-[10px] font-bold tracking-wider">
                        {formatStatus(project.current_status)}
                      </span>
                    </td>

                    <td className="p-4">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => openEdit(project)}
                          aria-label="Edit project"
                          className="p-1.5 rounded text-slate-500 hover:text-amber-400 hover:bg-slate-800 transition-colors"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(project)}
                          aria-label="Delete project"
                          className="p-1.5 rounded text-slate-500 hover:text-rose-400 hover:bg-slate-800 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}
      </div>

      {/* Create / edit modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSave}
            className="glass-panel p-6 rounded-xl border border-amber-500/20 max-w-lg w-full space-y-4 text-xs max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-sm text-slate-200">
                {editing ? `Edit lead ${editing.project_number}` : 'New solar lead'}
              </h4>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-500 hover:text-slate-300">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-slate-400 block">Customer name</label>
                <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputClass} />
              </div>
              <div className="space-y-1">
                <label className="text-slate-400 block">Phone</label>
                <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={inputClass} />
              </div>
              <div className="space-y-1">
                <label className="text-slate-400 block">Email</label>
                <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={inputClass} />
              </div>
              <div className="space-y-1">
                <label className="text-slate-400 block">Recommended kVA</label>
                <input value={form.kva} onChange={(e) => setForm({ ...form, kva: e.target.value })} placeholder="e.g. 5 KVA" className={inputClass} />
              </div>
              <div className="space-y-1 col-span-2">
                <label className="text-slate-400 block">Installation address</label>
                <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className={inputClass} />
              </div>
              <div className="space-y-1">
                <label className="text-slate-400 block">Property type</label>
                <select value={form.propertyType} onChange={(e) => setForm({ ...form, propertyType: e.target.value })} className={inputClass}>
                  <option value="Residential">Residential</option>
                  <option value="Commercial">Commercial</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-slate-400 block">Status</label>
                <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className={inputClass}>
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {formatStatus(s)}
                    </option>
                  ))}
                </select>
              </div>
              {editing && (
                <div className="space-y-1 col-span-2">
                  <label className="text-slate-400 block">Update notes (logged)</label>
                  <textarea
                    rows={2}
                    value={form.notes}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                    placeholder="e.g. Survey rescheduled to Friday, quote sent for 5KVA..."
                    className={`${inputClass} resize-none`}
                  />
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 bg-slate-900 border border-slate-800 text-slate-400 rounded"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 bg-amber-500 text-slate-950 hover:bg-amber-600 rounded font-bold disabled:opacity-50"
              >
                {saving ? 'Saving...' : editing ? 'Save changes' : 'Create lead'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
