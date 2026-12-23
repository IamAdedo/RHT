'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Laptop,
  MessageCircle,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  computeCashOffer,
  computeQuote,
  formatNaira,
  type BodyCondition,
  type CustomerDevice,
  type ScreenCondition,
} from '@/lib/tradein/quote';
import { TRADE_IN_RULES } from '@/lib/tradein/rules';
import { getDevice, listDevices } from '@/lib/tradein/devices';

interface CatalogProduct {
  id: string;
  title: string;
  price: number;
}

const SCREEN_OPTIONS: Array<{ value: ScreenCondition; label: string }> = [
  { value: 'perfect', label: 'Perfect, no marks' },
  { value: 'scratches', label: 'Scratches' },
  { value: 'cracked', label: 'Cracked' },
  { value: 'replaced', label: 'Replaced before' },
];

const BODY_OPTIONS: Array<{ value: BodyCondition; label: string }> = [
  { value: 'clean', label: 'Clean' },
  { value: 'dents', label: 'Dents' },
  { value: 'cracked_back', label: 'Cracked back, casing or hinge' },
];

const inputClass =
  'w-full text-sm bg-slate-900 border border-slate-800 rounded-lg p-2.5 text-slate-200 focus:outline-none focus:border-indigo-500 transition-colors';

export default function TradeInPage() {
  const devices = listDevices();

  const [modelId, setModelId] = useState(devices[0].id);
  const [storage, setStorage] = useState<number>(devices[0].storages[0]);
  const [battery, setBattery] = useState('90');
  const [batteryUnknown, setBatteryUnknown] = useState(false);
  const [screen, setScreen] = useState<ScreenCondition>('perfect');
  const [body, setBody] = useState<BodyCondition>('clean');
  const [biometric, setBiometric] = useState(true);
  const [accountRemoved, setAccountRemoved] = useState(true);
  const [repaired, setRepaired] = useState(false);
  const [hasBox, setHasBox] = useState(true);

  const [catalog, setCatalog] = useState<CatalogProduct[]>([]);
  const [targetId, setTargetId] = useState('');

  const [contact, setContact] = useState({ name: '', phone: '', email: '' });

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<{ reference: string; trade_in_value: number; top_up?: number } | null>(null);

  const model = getDevice(modelId);

  useEffect(() => {
    fetch('/api/products')
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setCatalog(data.map((p: any) => ({ id: p.id, title: p.title, price: Number(p.price) })));
        }
      })
      .catch(() => {});
  }, []);

  const onModelChange = (id: string) => {
    setModelId(id);
    const m = getDevice(id);
    if (m) setStorage(m.storages[0]);
  };

  const device: CustomerDevice = useMemo(
    () => ({
      modelId,
      storageGb: storage,
      batteryHealth: batteryUnknown ? null : Number(battery || 0),
      biometricWorks: biometric,
      screen,
      body,
      accountRemoved,
      repaired,
      hasBox,
    }),
    [modelId, storage, batteryUnknown, battery, biometric, screen, body, accountRemoved, repaired, hasBox]
  );

  const target = catalog.find((p) => p.id === targetId);
  const newPrice = target?.price ?? 0;
  const quote = useMemo(() => computeQuote(newPrice, device, TRADE_IN_RULES), [device, newPrice]);
  const cash = useMemo(() => computeCashOffer(device, TRADE_IN_RULES), [device]);

  const waNumber = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '+2348000000000').replace('+', '');
  const shareText = saved
    ? `Hi RIVA HNTR, my trade-in reference is ${saved.reference}. Trade-in value: ${formatNaira(saved.trade_in_value)}. I'd like to continue.`
    : '';
  const shareHref = `https://wa.me/${waNumber}?text=${encodeURIComponent(shareText)}`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contact.name.trim() || !contact.phone.trim()) {
      setError('Please add your name and phone number so we can reach you.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch('/api/trade-in', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model_id: modelId,
          storage_gb: storage,
          battery_health: batteryUnknown ? null : Number(battery),
          screen_condition: screen,
          body_condition: body,
          biometric_works: biometric,
          account_removed: accountRemoved,
          repaired,
          has_box: hasBox,
          target_product_id: targetId || null,
          contact_name: contact.name,
          contact_phone: contact.phone,
          contact_email: contact.email,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not submit your trade-in.');
      setSaved(data);
    } catch (err: any) {
      setError(err?.message || 'Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (saved) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 sm:px-6">
        <div className="glass-panel p-8 rounded-2xl border border-emerald-500/20 text-center space-y-5">
          <div className="w-16 h-16 bg-emerald-500/10 rounded-full border border-emerald-500/20 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-8 h-8 text-emerald-400" />
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl font-bold text-slate-200">Trade-in request received</h1>
            <p className="text-sm text-slate-400">
              Keep this reference. Our team will confirm the final value after inspecting the device.
            </p>
          </div>
          <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
            <span className="text-[10px] text-slate-500 block uppercase font-bold tracking-wider">Reference</span>
            <span className="text-3xl font-mono font-extrabold text-indigo-400">{saved.reference}</span>
            <p className="text-xs text-slate-400 mt-2">
              Estimated trade-in value: <span className="text-emerald-400 font-bold">{formatNaira(saved.trade_in_value)}</span>
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <a
              href={shareHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-600 font-semibold text-white transition-all text-sm"
            >
              <MessageCircle className="w-4 h-4" />
              Continue on WhatsApp
            </a>
            <button
              onClick={() => {
                setSaved(null);
                setContact({ name: '', phone: '', email: '' });
              }}
              className="px-5 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-850 font-semibold text-slate-300 border border-slate-800 text-sm"
            >
              Value another device
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-12 sm:px-6 lg:px-8 space-y-10">
      <div className="max-w-2xl">
        <span className="text-xs font-bold uppercase text-indigo-400 tracking-wider">Trade-In Desk</span>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-100 mt-1">Swap your old device for something new</h1>
        <p className="text-slate-400 mt-2 text-sm sm:text-base">
          Tell us about the device you want to trade in. We value it instantly, and you can put the credit
          toward anything in the shop.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        {/* Condition form */}
        <div className="lg:col-span-2 space-y-6">
          <div className="glass-panel p-6 sm:p-8 rounded-xl border border-slate-800/80 space-y-6">
            <h3 className="text-lg font-bold text-slate-200 border-b border-slate-800 pb-3 flex items-center gap-2">
              <Laptop className="w-5 h-5 text-indigo-400" />
              1. Your device
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-400 block">Model</label>
                <select value={modelId} onChange={(e) => onModelChange(e.target.value)} className={inputClass}>
                  {devices.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.brand} {d.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-400 block">Storage</label>
                <select value={storage} onChange={(e) => setStorage(Number(e.target.value))} className={inputClass}>
                  {(model?.storages ?? []).map((s) => (
                    <option key={s} value={s}>
                      {s}GB
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-400 block">Battery health (%)</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={batteryUnknown ? '' : battery}
                  disabled={batteryUnknown}
                  onChange={(e) => setBattery(e.target.value)}
                  placeholder={batteryUnknown ? "We'll check it" : '90'}
                  className={`${inputClass} ${batteryUnknown ? 'opacity-50' : ''}`}
                />
                <label className="flex items-center gap-2 text-[11px] text-slate-400 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={batteryUnknown}
                    onChange={(e) => setBatteryUnknown(e.target.checked)}
                    className="accent-indigo-500"
                  />
                  I don&apos;t know the battery health
                </label>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-400 block">Screen</label>
                <select value={screen} onChange={(e) => setScreen(e.target.value as ScreenCondition)} className={inputClass}>
                  {SCREEN_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-400 block">Body</label>
                <select value={body} onChange={(e) => setBody(e.target.value as BodyCondition)} className={inputClass}>
                  {BODY_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              {[
                { label: 'Face ID / fingerprint works', checked: biometric, set: setBiometric },
                { label: 'iCloud / Google account removed', checked: accountRemoved, set: setAccountRemoved },
                { label: 'Opened or repaired before', checked: repaired, set: setRepaired },
                { label: 'Original box included', checked: hasBox, set: setHasBox },
              ].map((t) => (
                <label
                  key={t.label}
                  className="flex items-center gap-2.5 p-3 rounded-lg bg-slate-900/60 border border-slate-850 text-xs text-slate-300 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={t.checked}
                    onChange={(e) => t.set(e.target.checked)}
                    className="w-4 h-4 accent-indigo-500"
                  />
                  {t.label}
                </label>
              ))}
            </div>
          </div>

          <div className="glass-panel p-6 sm:p-8 rounded-xl border border-slate-800/80 space-y-5">
            <h3 className="text-lg font-bold text-slate-200 border-b border-slate-800 pb-3 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-400" />
              2. Your details
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-400 block">Full name</label>
                <input value={contact.name} onChange={(e) => setContact({ ...contact, name: e.target.value })} className={inputClass} required />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-400 block">Phone</label>
                <input type="tel" value={contact.phone} onChange={(e) => setContact({ ...contact, phone: e.target.value })} className={inputClass} required />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-400 block">Email (optional)</label>
                <input type="email" value={contact.email} onChange={(e) => setContact({ ...contact, email: e.target.value })} className={inputClass} />
              </div>
            </div>

            {error && (
              <div className="flex items-center gap-2 p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {error}
              </div>
            )}
          </div>
        </div>

        {/* Live quote */}
        <div className="lg:sticky lg:top-24 space-y-4">
          <div className="glass-panel p-6 rounded-xl border border-indigo-500/20 bg-gradient-to-br from-slate-900/70 to-indigo-950/20 space-y-4">
            <h3 className="text-sm font-bold text-slate-200 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-indigo-400" />
              Instant valuation
            </h3>

            {quote.status !== 'ok' ? (
              <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs leading-relaxed">
                {quote.reason}
              </div>
            ) : (
              <>
                <div className="flex items-baseline justify-between text-xs text-slate-400">
                  <span>Clean value</span>
                  <span className="font-semibold text-slate-200">{formatNaira(quote.cleanValue)}</span>
                </div>

                {quote.lines.length > 0 && (
                  <ul className="space-y-1.5 border-y border-slate-800 py-3">
                    {quote.lines.map((line, i) => (
                      <li key={`${line.key}-${i}`} className="flex justify-between gap-3 text-[11px]">
                        <span className="text-slate-400">{line.label}</span>
                        <span className={line.amount <= 0 ? 'text-emerald-400 shrink-0' : 'text-rose-400 shrink-0'}>
                          {line.amount <= 0 ? '+' : '-'}
                          {formatNaira(Math.abs(line.amount))}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}

                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-500 block">Trade-in credit</span>
                  <span className="text-3xl font-extrabold text-emerald-400">{formatNaira(quote.tradeInValue)}</span>
                </div>

                {cash.status === 'ok' && (
                  <div className="flex items-center justify-between text-xs p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                    <span className="text-slate-400">Cash offer instead</span>
                    <span className="font-bold text-slate-200">{formatNaira(cash.tradeInValue)}</span>
                  </div>
                )}

                <div className="space-y-1">
                  <label className="text-[10px] uppercase font-bold text-slate-500 block">Applying to (optional)</label>
                  <select value={targetId} onChange={(e) => setTargetId(e.target.value)} className={inputClass}>
                    <option value="">No purchase selected</option>
                    {catalog.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title} · {formatNaira(p.price)}
                      </option>
                    ))}
                  </select>
                </div>

                {target && (
                  <div className="flex items-center justify-between p-3 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-xs">
                    <span className="text-indigo-300">Balance to pay</span>
                    <span className="font-extrabold text-indigo-200">{formatNaira(Math.max(0, quote.topUp))}</span>
                  </div>
                )}

                <ul className="space-y-1">
                  {quote.notes.map((n) => (
                    <li key={n} className="text-[10px] text-slate-500 leading-relaxed">
                      • {n}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting || quote.status !== 'ok'}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-lg bg-indigo-500 hover:bg-indigo-600 text-white font-semibold shadow-lg hover:shadow-indigo-500/20 transition-all disabled:opacity-50 cursor-pointer"
          >
            {submitting ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                Submitting...
              </>
            ) : (
              <>
                Get this quote
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>

          <p className="text-[10px] text-slate-500 text-center leading-relaxed">
            Final value is confirmed after inspection. You can also visit us at Ibrahim Taiwo Road, Ilorin, or{' '}
            <Link href="/repairs" className="text-indigo-400 hover:underline">
              book a repair
            </Link>
            .
          </p>
        </div>
      </form>
    </div>
  );
}
