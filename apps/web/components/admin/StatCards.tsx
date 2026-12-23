import type { LucideIcon } from 'lucide-react';

export interface StatItem {
  label: string;
  value: string;
  hint?: string;
  icon?: LucideIcon;
  /** Tailwind text color for the value/icon, e.g. "text-emerald-400". */
  tone?: string;
}

/**
 * Compact metric tiles shared by the admin consoles. Presentational only, so
 * it works from both server and client components.
 */
export default function StatCards({ items }: { items: StatItem[] }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      {items.map((s) => {
        const Icon = s.icon;
        return (
          <div key={s.label} className="glass-panel p-4 rounded-xl border border-slate-800/80">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] uppercase font-bold text-slate-500 truncate">{s.label}</span>
              {Icon && <Icon className={`w-4 h-4 shrink-0 ${s.tone ?? 'text-indigo-400'}`} />}
            </div>
            <p className={`text-xl font-extrabold mt-1.5 ${s.tone ?? 'text-slate-100'}`}>{s.value}</p>
            {s.hint && <p className="text-[10px] text-slate-500 mt-0.5">{s.hint}</p>}
          </div>
        );
      })}
    </div>
  );
}
