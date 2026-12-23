'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BatteryCharging,
  CheckCircle2,
  Gauge,
  Info,
  MessageCircle,
  Minus,
  Plus,
  ShieldAlert,
  Sun,
  XCircle,
} from 'lucide-react';
import { CITIES, CHEMISTRY, loadsFromProfile } from '@/lib/solarcheck/data';
import { runSolarCheck } from '@/lib/solarcheck/engine';
import type { Chemistry, CheckResult, LoadItem, QuoteInput, Status } from '@/lib/solarcheck/types';

const inputClass =
  'w-full text-sm bg-slate-900 border border-slate-800 rounded-lg p-2.5 text-slate-200 focus:outline-none focus:border-amber-500 transition-colors';

const STATUS_STYLE: Record<Status, { badge: string; icon: React.ElementType; label: string }> = {
  pass: { badge: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20', icon: CheckCircle2, label: 'Pass' },
  tight: { badge: 'bg-amber-500/10 text-amber-400 border-amber-500/20', icon: AlertTriangle, label: 'Tight' },
  warn: { badge: 'bg-amber-500/10 text-amber-400 border-amber-500/20', icon: AlertTriangle, label: 'Check' },
  check: { badge: 'bg-blue-500/10 text-blue-400 border-blue-500/20', icon: Info, label: 'Ask' },
  fail: { badge: 'bg-rose-500/10 text-rose-400 border-rose-500/20', icon: XCircle, label: 'Fails' },
  info: { badge: 'bg-slate-800 text-slate-400 border-slate-700', icon: Info, label: 'Info' },
};

const VERDICT_STYLE = {
  looks_right: {
    label: 'Looks right',
    text: 'text-emerald-400',
    box: 'bg-emerald-500/10 border-emerald-500/25',
    icon: CheckCircle2,
  },
  check_before_you_pay: {
    label: 'Check before you pay',
    text: 'text-amber-400',
    box: 'bg-amber-500/10 border-amber-500/25',
    icon: AlertTriangle,
  },
  dont_pay_yet: {
    label: "Don't pay yet",
    text: 'text-rose-400',
    box: 'bg-rose-500/10 border-rose-500/25',
    icon: ShieldAlert,
  },
} as const;

const DEFAULT_QUOTE: QuoteInput = {
  inverterKva: 3,
  systemVolts: 24,
  batteryChemistry: 'tubular',
  batteryVolts: 12,
  batteryAh: 200,
  batteryCount: 4,
  panelWatts: 450,
  panelCount: 4,
  quoteTotal: 0,
  hasChargeController: true,
  hasBreakers: true,
  hasEarthing: true,
  hasWarranty: false,
};

export default function SolarCheckPage() {
  const [cityId, setCityId] = useState('ilorin');
  const [profile, setProfile] = useState('flat');
  const [loads, setLoads] = useState<LoadItem[]>(() => loadsFromProfile('flat'));
  const [quote, setQuote] = useState<QuoteInput>(DEFAULT_QUOTE);

  const report = useMemo(() => runSolarCheck({ cityId, quote, loads }), [cityId, quote, loads]);

  const setQty = (id: string, qty: number) =>
    setLoads((prev) => prev.map((l) => (l.id === id ? { ...l, qty: Math.max(0, qty) } : l)));

  const applyProfile = (p: string) => {
    setProfile(p);
    setLoads(loadsFromProfile(p));
  };

  const setNum = (key: keyof QuoteInput, value: number) =>
    setQuote((prev) => ({ ...prev, [key]: Math.max(0, value) }));

  const verdict = VERDICT_STYLE[report.verdict];
  const VerdictIcon = verdict.icon;

  const waNumber = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '+2348000000000').replace('+', '');
  const shareText = `Hi RIVA HNTR, I checked a solar quote (${quote.inverterKva} kVA inverter, ${quote.batteryCount}×${quote.batteryAh}Ah ${CHEMISTRY[quote.batteryChemistry].label}, ${quote.panelCount}×${quote.panelWatts}W panels, ${CITIES.find((c) => c.id === cityId)?.name}). The checker says: ${verdict.label}. Can your team review it?`;
  const shareHref = `https://wa.me/${waNumber}?text=${encodeURIComponent(shareText)}`;

  return (
    <div className="max-w-7xl mx-auto px-4 py-12 sm:px-6 lg:px-8 space-y-10">
      <div className="max-w-2xl">
        <span className="text-xs font-bold uppercase text-amber-400 tracking-wider">Solar Quote Checker</span>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-100 mt-1">Check a solar quote before you pay</h1>
        <p className="text-slate-400 mt-2 text-sm sm:text-base">
          Put in the parts an installer quoted and what your house runs. We check whether the inverter carries it,
          whether the battery lasts the night, and whether the panels refill in the dullest month.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        {/* ---------------------------- form ---------------------------- */}
        <div className="lg:col-span-2 space-y-6">
          {/* house */}
          <section className="glass-panel p-6 sm:p-8 rounded-xl border border-slate-800/80 space-y-5">
            <h2 className="text-lg font-bold text-slate-200 border-b border-slate-800 pb-3 flex items-center gap-2">
              <Gauge className="w-5 h-5 text-amber-400" />
              1. What the house runs
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-400 block">City / state</label>
                <select value={cityId} onChange={(e) => setCityId(e.target.value)} className={inputClass}>
                  {CITIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <p className="text-[10px] text-slate-500">Used for the dullest-month sunshine estimate.</p>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-400 block">Start from</label>
                <div className="flex gap-2">
                  {[
                    { id: 'flat', label: 'Small flat' },
                    { id: 'family', label: 'Family house' },
                    { id: 'office', label: 'Home office' },
                  ].map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => applyProfile(p.id)}
                      className={`flex-1 px-2 py-2 rounded-lg text-xs font-semibold border transition-all ${
                        profile === p.id
                          ? 'bg-amber-500/10 text-amber-300 border-amber-500/30'
                          : 'text-slate-300 border-slate-800 hover:bg-slate-900'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-2">
              {loads.map((l) => (
                <div
                  key={l.id}
                  className="flex items-center justify-between p-3 rounded-lg bg-slate-900/60 border border-slate-850"
                >
                  <div>
                    <span className="text-sm font-semibold text-slate-200 block">{l.name}</span>
                    <span className="text-[11px] text-slate-500">
                      {l.watts} W · {l.dayHours}h day / {l.nightHours}h night
                    </span>
                  </div>
                  <div className="flex items-center bg-slate-950 border border-slate-800 rounded">
                    <button
                      type="button"
                      onClick={() => setQty(l.id, l.qty - 1)}
                      className="px-2.5 py-1 text-slate-400 hover:text-slate-200"
                      aria-label={`Fewer ${l.name}`}
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="w-6 text-center text-xs font-semibold text-slate-200">{l.qty}</span>
                    <button
                      type="button"
                      onClick={() => setQty(l.id, l.qty + 1)}
                      className="px-2.5 py-1 text-slate-400 hover:text-slate-200"
                      aria-label={`More ${l.name}`}
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* quote */}
          <section className="glass-panel p-6 sm:p-8 rounded-xl border border-slate-800/80 space-y-5">
            <h2 className="text-lg font-bold text-slate-200 border-b border-slate-800 pb-3 flex items-center gap-2">
              <BatteryCharging className="w-5 h-5 text-emerald-400" />
              2. What the installer quoted
            </h2>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-400 block">Inverter (kVA)</label>
                <input type="number" min={0} step={0.5} value={quote.inverterKva} onChange={(e) => setNum('inverterKva', Number(e.target.value))} className={inputClass} />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-400 block">System volts</label>
                <select value={quote.systemVolts} onChange={(e) => setNum('systemVolts', Number(e.target.value))} className={inputClass}>
                  {[12, 24, 48].map((v) => (
                    <option key={v} value={v}>
                      {v} V
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-400 block">Battery type</label>
                <select value={quote.batteryChemistry} onChange={(e) => setQuote({ ...quote, batteryChemistry: e.target.value as Chemistry })} className={inputClass}>
                  {(Object.keys(CHEMISTRY) as Chemistry[]).map((c) => (
                    <option key={c} value={c}>
                      {CHEMISTRY[c].label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-400 block">Quote total (₦)</label>
                <input type="number" min={0} step={10000} value={quote.quoteTotal || ''} placeholder="optional" onChange={(e) => setNum('quoteTotal', Number(e.target.value))} className={inputClass} />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-400 block">Battery volts</label>
                <select value={quote.batteryVolts} onChange={(e) => setNum('batteryVolts', Number(e.target.value))} className={inputClass}>
                  {[12].map((v) => (
                    <option key={v} value={v}>
                      {v} V
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-400 block">Battery Ah</label>
                <input type="number" min={0} value={quote.batteryAh} onChange={(e) => setNum('batteryAh', Number(e.target.value))} className={inputClass} />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-400 block">Battery count</label>
                <input type="number" min={0} value={quote.batteryCount} onChange={(e) => setNum('batteryCount', Number(e.target.value))} className={inputClass} />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-400 block">Panel W each</label>
                <input type="number" min={0} value={quote.panelWatts} onChange={(e) => setNum('panelWatts', Number(e.target.value))} className={inputClass} />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-400 block">Panel count</label>
                <input type="number" min={0} value={quote.panelCount} onChange={(e) => setNum('panelCount', Number(e.target.value))} className={inputClass} />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2">
              {[
                { key: 'hasChargeController' as const, label: 'Charge controller / MPPT' },
                { key: 'hasBreakers' as const, label: 'DC/AC breakers' },
                { key: 'hasEarthing' as const, label: 'Earthing' },
                { key: 'hasWarranty' as const, label: 'Warranty in writing' },
              ].map((c) => (
                <label key={c.key} className="flex items-center gap-2 p-3 rounded-lg bg-slate-900/60 border border-slate-850 text-[11px] text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={quote[c.key]}
                    onChange={(e) => setQuote({ ...quote, [c.key]: e.target.checked })}
                    className="w-4 h-4 accent-amber-500"
                  />
                  {c.label}
                </label>
              ))}
            </div>
          </section>
        </div>

        {/* --------------------------- result --------------------------- */}
        <div className="lg:sticky lg:top-24 space-y-4">
          <div className={`glass-panel p-6 rounded-xl border ${verdict.box} space-y-4`}>
            <div className="flex items-center gap-2">
              <VerdictIcon className={`w-5 h-5 ${verdict.text}`} />
              <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">Verdict</span>
            </div>
            <p className={`text-2xl font-extrabold ${verdict.text}`}>{verdict.label}</p>

            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                <span className="text-slate-500 block">Busiest hour</span>
                <span className="font-bold text-slate-200">{report.energy.continuousWatts} W</span>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                <span className="text-slate-500 block">Starting surge</span>
                <span className="font-bold text-slate-200">{report.energy.surgeWatts} W</span>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                <span className="text-slate-500 block">Night coverage</span>
                <span className="font-bold text-slate-200">{report.energy.nightHoursCovered} h</span>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                <span className="text-slate-500 block">PV / need day</span>
                <span className="font-bold text-slate-200">
                  {report.energy.dailyPvKwh} / {report.energy.dailyNeedKwh} kWh
                </span>
              </div>
            </div>

            <a
              href={shareHref}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-semibold transition-all"
            >
              <MessageCircle className="w-4 h-4" />
              Send this to our team
            </a>
          </div>

          <div className="glass-panel p-5 rounded-xl border border-slate-800/80 space-y-3">
            <h3 className="text-sm font-bold text-slate-200 flex items-center gap-1.5">
              <Sun className="w-4 h-4 text-amber-400" />
              The checks
            </h3>
            <ul className="space-y-3">
              {report.checks.map((c: CheckResult) => {
                const style = STATUS_STYLE[c.status];
                const Icon = style.icon;
                return (
                  <li key={c.id} className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-200">{c.title}</span>
                      <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[9px] font-bold uppercase shrink-0 ${style.badge}`}>
                        <Icon className="w-3 h-3" />
                        {style.label}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">{c.summary}</p>
                    {c.detail && <p className="text-[10px] text-slate-500 leading-relaxed">{c.detail}</p>}
                  </li>
                );
              })}
            </ul>
          </div>

          {report.fixes.length > 0 && (
            <div className="glass-panel p-5 rounded-xl border border-indigo-500/20 space-y-2">
              <h3 className="text-sm font-bold text-indigo-300 flex items-center gap-1.5">
                <ArrowRight className="w-4 h-4" />
                What to ask for
              </h3>
              <ul className="space-y-1.5">
                {report.fixes.map((f) => (
                  <li key={f} className="text-[11px] text-slate-400 leading-relaxed">
                    • {f}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <p className="text-[10px] text-slate-500 leading-relaxed text-center">
            A guide, not a survey. Sunshine is a long-term average and the final design belongs to a certified installer.
          </p>
        </div>
      </div>
    </div>
  );
}
