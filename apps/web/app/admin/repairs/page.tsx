'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Wrench, CheckCircle2, RefreshCw, AlertTriangle, ArrowRight, User, PlusCircle, MessageSquare, Search, Plus, Trash2, X } from 'lucide-react';
import StatCards from '@/components/admin/StatCards';

interface RepairTicket {
  id: string;
  ticket_number: string;
  device_model: string;
  fault_description: string;
  estimated_cost: number | null;
  current_status: string;
  created_at: string;
  guest_info?: {
    name: string;
    phone: string;
    email: string;
  };
}

const MOCK_REPAIRS: RepairTicket[] = [
  {
    id: 'r1',
    ticket_number: 'REP-2026-9021',
    device_model: 'Asus ROG Strix G15',
    fault_description: 'GPU overheating under load and causing immediate screen artifact lockups. Needs fresh liquid metal thermal repasting.',
    estimated_cost: 35000,
    current_status: 'diagnosing',
    created_at: '2026-08-11T09:00:00Z',
    guest_info: { name: 'Emeka Obi', phone: '08129302910', email: 'emeka@gmail.com' },
  },
  {
    id: 'r2',
    ticket_number: 'REP-2026-1042',
    device_model: 'HP EliteBook 840 G7',
    fault_description: 'Liquid spilled on keyboard. Keycaps are sticky and keys Q, W, E, R are completely unresponsive.',
    estimated_cost: null,
    current_status: 'submitted',
    created_at: '2026-08-11T14:20:00Z',
    guest_info: { name: 'Sarah Lawson', phone: '08023940192', email: 'sarah@yahoo.com' },
  },
  {
    id: 'r3',
    ticket_number: 'REP-2026-4409',
    device_model: 'MacBook Air M1',
    fault_description: 'Cracked liquid crystal screen. Needs complete upper clamshell assembly swap.',
    estimated_cost: 120000,
    current_status: 'repairing',
    created_at: '2026-08-10T11:00:00Z',
    guest_info: { name: 'Damilola George', phone: '07038102910', email: 'dami@icloud.com' },
  },
];

const COLUMNS = [
  { id: 'submitted', title: 'Submitted', color: 'border-slate-800' },
  { id: 'diagnosing', title: 'Diagnosing', color: 'border-blue-500/30' },
  { id: 'awaiting_approval', title: 'Awaiting Approval', color: 'border-purple-500/30' },
  { id: 'repairing', title: 'Repairing', color: 'border-amber-500/30' },
  { id: 'ready_for_pickup', title: 'Ready for Pickup', color: 'border-emerald-500/30' },
];

export default function AdminRepairs() {
  const [tickets, setTickets] = useState<RepairTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Diagnostics Notes dialog state
  const [selectedTicket, setSelectedTicket] = useState<RepairTicket | null>(null);
  const [notes, setNotes] = useState('');
  const [estimatedCost, setEstimatedCost] = useState(0);
  const [newStatus, setNewStatus] = useState('diagnosing');
  const [editDevice, setEditDevice] = useState('');
  const [editFault, setEditFault] = useState('');

  // Create modal
  const [newOpen, setNewOpen] = useState(false);
  const [savingNew, setSavingNew] = useState(false);
  const [newForm, setNewForm] = useState({
    device: '',
    fault: '',
    name: '',
    phone: '',
    email: '',
    status: 'submitted',
    cost: '',
  });

  const loadTickets = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/repairs');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load repair tickets');
      if (data && data.length > 0) {
        setTickets(data as RepairTicket[]);
      } else {
        setTickets(MOCK_REPAIRS);
      }
    } catch (err) {
      console.warn('Unable to query repair tickets from the API. Loading fallbacks.');
      setTickets(MOCK_REPAIRS);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTickets();
  }, []);

  const handleOpenDiagnostics = (ticket: RepairTicket) => {
    setSelectedTicket(ticket);
    setNotes('');
    setEstimatedCost(ticket.estimated_cost || 15000);
    setNewStatus(ticket.current_status);
    setEditDevice(ticket.device_model);
    setEditFault(ticket.fault_description);
  };

  const handleSaveDiagnostics = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket) return;

    try {
      // Update the repair ticket and append the technician log server-side.
      const res = await fetch('/api/repairs', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: selectedTicket.id,
          current_status: newStatus,
          estimated_cost: estimatedCost,
          device_model: editDevice,
          fault_description: editFault,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update ticket');

      // Update local state
      setTickets(
        tickets.map((t) =>
          t.id === selectedTicket.id
            ? {
                ...t,
                current_status: newStatus,
                estimated_cost: estimatedCost,
                device_model: editDevice,
                fault_description: editFault,
              }
            : t
        )
      );

      alert(`Ticket ${selectedTicket.ticket_number} updated successfully.`);
    } catch (err: any) {
      alert(err?.message || 'Could not update the ticket.');
    } finally {
      setSelectedTicket(null);
    }
  };

  const handleDeleteTicket = async (ticket: RepairTicket) => {
    if (!confirm(`Delete repair ticket ${ticket.ticket_number}? This cannot be undone.`)) return;
    try {
      const res = await fetch(`/api/repairs?id=${encodeURIComponent(ticket.id)}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete ticket');
      setTickets((prev) => prev.filter((t) => t.id !== ticket.id));
    } catch (err: any) {
      alert(err?.message || 'Could not delete the ticket.');
    }
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newForm.device || !newForm.fault) {
      alert('Device model and fault description are required.');
      return;
    }
    setSavingNew(true);
    try {
      const res = await fetch('/api/repairs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          device_model: newForm.device,
          fault_description: newForm.fault,
          guest_info: { name: newForm.name, phone: newForm.phone, email: newForm.email },
          current_status: newForm.status,
          estimated_cost: newForm.cost || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create ticket');
      setTickets((prev) => [data as RepairTicket, ...prev]);
      setNewOpen(false);
      setNewForm({ device: '', fault: '', name: '', phone: '', email: '', status: 'submitted', cost: '' });
    } catch (err: any) {
      alert(err?.message || 'Could not create the ticket.');
    } finally {
      setSavingNew(false);
    }
  };

  const stats = useMemo(() => {
    const open = tickets.filter((t) => t.current_status !== 'completed');
    const estimate = tickets.reduce((sum, t) => sum + (t.estimated_cost ?? 0), 0);
    return {
      open: open.length,
      repairing: tickets.filter((t) => t.current_status === 'repairing').length,
      awaiting: tickets.filter((t) => t.current_status === 'awaiting_approval').length,
      estimate,
    };
  }, [tickets]);

  const visibleTickets = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return tickets;
    return tickets.filter((t) =>
      [t.ticket_number, t.device_model, t.fault_description, t.guest_info?.name, t.guest_info?.phone]
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [tickets, search]);

  return (
    <div className="space-y-6">
      <StatCards
        items={[
          { label: 'Open Tickets', value: String(stats.open), hint: `${tickets.length} total`, icon: Wrench, tone: 'text-emerald-400' },
          { label: 'In Repair', value: String(stats.repairing), hint: 'at the bench', icon: RefreshCw, tone: 'text-amber-400' },
          { label: 'Awaiting Approval', value: String(stats.awaiting), hint: 'quotes pending', icon: AlertTriangle, tone: 'text-purple-400' },
          { label: 'Estimated Value', value: `₦${stats.estimate.toLocaleString('en-NG')}`, hint: 'sum of repair estimates', icon: CheckCircle2, tone: 'text-indigo-400' },
        ]}
      />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <h3 className="font-bold text-base text-slate-200 flex items-center gap-1.5">
          <Wrench className="w-5 h-5 text-emerald-400" />
          Hardware Technician Repairs Kanban
        </h3>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setNewOpen(true)}
            className="px-3.5 py-2 bg-emerald-500 hover:bg-emerald-600 text-white rounded-lg text-xs font-bold flex items-center gap-1"
          >
            <Plus className="w-4 h-4" /> New ticket
          </button>
          <div className="relative">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tickets..."
              className="text-xs bg-slate-950 border border-slate-800 rounded-lg py-2 pl-8 pr-3 text-slate-200 focus:outline-none focus:border-emerald-500 w-44"
            />
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2.5" />
          </div>
          <button
            onClick={loadTickets}
            className="p-2 bg-slate-900 border border-slate-800 hover:bg-slate-800 text-slate-400 rounded-lg"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-20 text-slate-500">
          <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-emerald-400" />
          Loading repair boards...
        </div>
      ) : (
        /* Kanban Columns Grid */
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4 overflow-x-auto min-h-[60vh] pb-10">
          {COLUMNS.map((col) => {
            const colTickets = visibleTickets.filter((t) => t.current_status === col.id);
            return (
              <div
                key={col.id}
                className="bg-slate-950/40 border border-slate-900 rounded-xl p-3 space-y-3 flex flex-col min-w-[220px]"
              >
                {/* Column Title */}
                <div className="flex items-center justify-between border-b border-slate-900 pb-2">
                  <span className="text-xs font-bold text-slate-350">{col.title}</span>
                  <span className="px-2 py-0.5 rounded bg-slate-900 text-[10px] font-bold text-indigo-400 border border-slate-800">
                    {colTickets.length}
                  </span>
                </div>

                {/* Ticket cards */}
                <div className="flex-1 space-y-3">
                  {colTickets.map((ticket) => (
                    <div
                      key={ticket.id}
                      onClick={() => handleOpenDiagnostics(ticket)}
                      className={`glass-panel p-3.5 rounded-lg border-l-4 ${col.color} hover:border-indigo-500/50 transition-all cursor-pointer space-y-2.5 text-left`}
                    >
                      <div className="flex justify-between items-start gap-1">
                        <span className="font-mono font-bold text-[10px] text-indigo-400">
                          {ticket.ticket_number}
                        </span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteTicket(ticket);
                          }}
                          aria-label="Delete ticket"
                          className="p-0.5 rounded text-slate-600 hover:text-rose-400 transition-colors"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>

                      <h4 className="font-bold text-xs text-slate-200 line-clamp-1">
                        {ticket.device_model}
                      </h4>

                      <p className="text-[10px] text-slate-400 line-clamp-2 leading-relaxed">
                        {ticket.fault_description}
                      </p>

                      <div className="pt-2 border-t border-slate-900 flex justify-between items-center text-[9px] text-slate-500">
                        {ticket.estimated_cost ? (
                          <span className="font-semibold text-emerald-400">
                            ₦{ticket.estimated_cost.toLocaleString('en-NG')}
                          </span>
                        ) : (
                          <span className="text-amber-500 font-semibold">Estimate Pending</span>
                        )}
                        <span className="flex items-center gap-0.5">
                          <User className="w-3 h-3" />
                          {ticket.guest_info?.name.split(' ')[0]}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Diagnostics Modal Dialog */}
      {selectedTicket && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel p-6 rounded-xl border border-indigo-500/25 max-w-md w-full space-y-4 animate-scaleUp text-left">
            <div>
              <h4 className="font-bold text-base text-slate-250">
                Repair Log & diagnostics: {selectedTicket.ticket_number}
              </h4>
              <p className="text-xs text-slate-450 mt-0.5">
                Model: {selectedTicket.device_model}
              </p>
            </div>

            <form onSubmit={handleSaveDiagnostics} className="space-y-4 text-xs">
              <div className="space-y-1">
                <label className="text-slate-400 block font-semibold">Device Model</label>
                <input
                  value={editDevice}
                  onChange={(e) => setEditDevice(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded p-2 text-slate-200"
                />
              </div>

              <div className="space-y-1">
                <label className="text-slate-400 block font-semibold">Fault Description</label>
                <textarea
                  rows={2}
                  value={editFault}
                  onChange={(e) => setEditFault(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded p-2 text-slate-200 resize-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-slate-400 block font-semibold">Update Status</label>
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded p-2 text-slate-200"
                >
                  <option value="submitted">Submitted</option>
                  <option value="diagnosing">Diagnosing</option>
                  <option value="awaiting_approval">Awaiting Approval</option>
                  <option value="repairing">Repairing</option>
                  <option value="ready_for_pickup">Ready for Pickup</option>
                  <option value="completed">Completed</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-slate-400 block font-semibold">Estimated Repair Cost (₦)</label>
                <input
                  type="number"
                  value={estimatedCost}
                  onChange={(e) => setEstimatedCost(Number(e.target.value))}
                  className="w-full bg-slate-900 border border-slate-800 rounded p-2 text-slate-200"
                />
              </div>

              <div className="space-y-1">
                <label className="text-slate-400 block font-semibold">Add Diagnostics / Job Notes</label>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. CPU repaste complete, screen swapped successfully..."
                  className="w-full bg-slate-900 border border-slate-800 rounded p-2 text-slate-200 resize-none"
                  required
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedTicket(null)}
                  className="px-4 py-2 bg-slate-900 border border-slate-800 text-slate-400 rounded"
                >
                  Close
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-indigo-500 hover:bg-indigo-600 text-white rounded font-bold"
                >
                  Save technician Updates
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create ticket modal */}
      {newOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateTicket}
            className="glass-panel p-6 rounded-xl border border-emerald-500/20 max-w-lg w-full space-y-4 text-xs max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-sm text-slate-200">New repair ticket</h4>
              <button type="button" onClick={() => setNewOpen(false)} className="text-slate-500 hover:text-slate-300">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1 col-span-2">
                <label className="text-slate-400 block">Device model *</label>
                <input
                  value={newForm.device}
                  onChange={(e) => setNewForm({ ...newForm, device: e.target.value })}
                  placeholder="e.g. HP EliteBook 840 G7"
                  className="w-full bg-slate-900 border border-slate-800 rounded p-2 text-slate-200"
                  required
                />
              </div>
              <div className="space-y-1 col-span-2">
                <label className="text-slate-400 block">Fault description *</label>
                <textarea
                  rows={2}
                  value={newForm.fault}
                  onChange={(e) => setNewForm({ ...newForm, fault: e.target.value })}
                  placeholder="What is wrong with the device?"
                  className="w-full bg-slate-900 border border-slate-800 rounded p-2 text-slate-200 resize-none"
                  required
                />
              </div>
              <div className="space-y-1">
                <label className="text-slate-400 block">Customer name</label>
                <input value={newForm.name} onChange={(e) => setNewForm({ ...newForm, name: e.target.value })} className="w-full bg-slate-900 border border-slate-800 rounded p-2 text-slate-200" />
              </div>
              <div className="space-y-1">
                <label className="text-slate-400 block">Phone</label>
                <input value={newForm.phone} onChange={(e) => setNewForm({ ...newForm, phone: e.target.value })} className="w-full bg-slate-900 border border-slate-800 rounded p-2 text-slate-200" />
              </div>
              <div className="space-y-1">
                <label className="text-slate-400 block">Email</label>
                <input type="email" value={newForm.email} onChange={(e) => setNewForm({ ...newForm, email: e.target.value })} className="w-full bg-slate-900 border border-slate-800 rounded p-2 text-slate-200" />
              </div>
              <div className="space-y-1">
                <label className="text-slate-400 block">Estimate (₦)</label>
                <input type="number" value={newForm.cost} onChange={(e) => setNewForm({ ...newForm, cost: e.target.value })} className="w-full bg-slate-900 border border-slate-800 rounded p-2 text-slate-200" />
              </div>
              <div className="space-y-1 col-span-2">
                <label className="text-slate-400 block">Starting status</label>
                <select value={newForm.status} onChange={(e) => setNewForm({ ...newForm, status: e.target.value })} className="w-full bg-slate-900 border border-slate-800 rounded p-2 text-slate-200">
                  <option value="submitted">Submitted</option>
                  <option value="received">Received</option>
                  <option value="diagnosing">Diagnosing</option>
                  <option value="awaiting_approval">Awaiting Approval</option>
                  <option value="repairing">Repairing</option>
                  <option value="ready_for_pickup">Ready for Pickup</option>
                  <option value="completed">Completed</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setNewOpen(false)} className="px-4 py-2 bg-slate-900 border border-slate-800 text-slate-400 rounded">
                Cancel
              </button>
              <button type="submit" disabled={savingNew} className="px-4 py-2 bg-emerald-500 hover:bg-emerald-600 text-white rounded font-bold disabled:opacity-50">
                {savingNew ? 'Creating...' : 'Create ticket'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
