import { desc } from 'drizzle-orm';
import {
  Activity,
  BarChart3,
  BatteryCharging,
  Laptop,
  Package,
  Repeat,
  Sun,
  TrendingUp,
  Users,
  Wrench,
} from 'lucide-react';
import {
  getDb,
  orders,
  products,
  repairTickets,
  solarProjects,
  tradeInQuotes,
} from '@riva/db';
import { user as userTable } from '@riva/db/schema';
import StatCards from '@/components/admin/StatCards';
import { formatDate, formatNaira, prettifyStatus, statusTone } from '@/lib/format';
import type { OrderGuestInfo } from '@/lib/serializers';

export const dynamic = 'force-dynamic';

const DAYS = 14;
const PAID_EXCLUDED = new Set(['pending_payment', 'cancelled']);

export default async function AdminTelemetryPage() {
  const db = getDb();
  const [orderRows, productRows, repairRows, solarRows, tradeInRows, userRows] = await Promise.all([
    db.select().from(orders).orderBy(desc(orders.createdAt)),
    db.select({ id: products.id, stock: products.stockQuantity, active: products.isActive }).from(products),
    db.select({ id: repairTickets.id, status: repairTickets.currentStatus }).from(repairTickets),
    db.select({ id: solarProjects.id, status: solarProjects.currentStatus }).from(solarProjects),
    db.select({ status: tradeInQuotes.status, value: tradeInQuotes.tradeInValue }).from(tradeInQuotes),
    db.select({ id: userTable.id }).from(userTable),
  ]);

  const paid = orderRows.filter((o) => !PAID_EXCLUDED.has(o.currentStatus));
  const revenue = paid.reduce((s, o) => s + Number(o.totalAmount), 0);
  const aov = paid.length > 0 ? revenue / paid.length : 0;

  // Daily revenue for the last 14 days.
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const days = Array.from({ length: DAYS }, (_, i) => {
    const start = new Date(today);
    start.setDate(start.getDate() - (DAYS - 1 - i));
    const end = new Date(start);
    end.setDate(end.getDate() + 1);
    const dayOrders = paid.filter((o) => o.createdAt && o.createdAt >= start && o.createdAt < end);
    return {
      date: start,
      orders: dayOrders.length,
      revenue: dayOrders.reduce((s, o) => s + Number(o.totalAmount), 0),
    };
  });
  const maxDayRevenue = Math.max(1, ...days.map((d) => d.revenue));

  // Gateway split.
  const gateways = ['paystack', 'monnify'].map((g) => {
    const rows = paid.filter((o) => o.paymentGateway === g);
    return { gateway: g, count: rows.length, amount: rows.reduce((s, o) => s + Number(o.totalAmount), 0) };
  });

  // Status funnel.
  const statuses = [
    'pending_payment',
    'payment_verified',
    'processing',
    'out_for_delivery',
    'ready_for_pickup',
    'completed',
    'cancelled',
  ];
  const statusCounts = statuses.map((status) => ({
    status,
    count: orderRows.filter((o) => o.currentStatus === status).length,
  }));
  const maxStatus = Math.max(1, ...statusCounts.map((s) => s.count));

  // Best sellers across paid orders.
  const productMap = new Map<string, { title: string; qty: number; revenue: number }>();
  for (const order of paid) {
    const items = ((order.guestInfo as OrderGuestInfo | null)?.items ?? []);
    for (const item of items) {
      const key = item.id ?? item.title ?? 'unknown';
      const entry = productMap.get(key) ?? { title: item.title ?? 'Unknown item', qty: 0, revenue: 0 };
      entry.qty += item.quantity ?? 0;
      entry.revenue += (item.price ?? 0) * (item.quantity ?? 0);
      productMap.set(key, entry);
    }
  }
  const bestSellers = [...productMap.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 6);

  const tradeInValue = tradeInRows.reduce((s, r) => s + Number(r.value), 0);

  return (
    <div className="space-y-8">
      <div className="border-b border-slate-800 pb-4">
        <span className="text-[10px] uppercase font-bold text-indigo-400 tracking-wider">Analytics</span>
        <h2 className="text-xl font-extrabold text-slate-100 flex items-center gap-2">
          <Activity className="w-5 h-5 text-indigo-400" />
          Sales Dashboard
        </h2>
      </div>

      <StatCards
        items={[
          { label: 'Verified Revenue', value: formatNaira(revenue), hint: `${paid.length} paid order(s)`, icon: TrendingUp, tone: 'text-emerald-400' },
          { label: 'Average Order', value: formatNaira(aov), hint: 'per paid order', icon: BarChart3, tone: 'text-indigo-400' },
          { label: 'Orders', value: String(orderRows.length), hint: `${orderRows.filter((o) => o.currentStatus === 'pending_payment').length} awaiting payment`, icon: Package, tone: 'text-blue-400' },
          { label: 'Accounts', value: String(userRows.length), hint: 'registered users', icon: Users, tone: 'text-fuchsia-400' },
        ]}
      />

      {/* Revenue chart */}
      <section className="glass-panel p-5 rounded-xl border border-slate-800/80 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-200 flex items-center gap-1.5">
            <BarChart3 className="w-4 h-4 text-indigo-400" />
            Revenue · last {DAYS} days
          </h3>
          <span className="text-[10px] text-slate-500">
            peak {formatNaira(maxDayRevenue)} / day
          </span>
        </div>

        <div className="flex items-end gap-1.5 h-36">
          {days.map((d) => (
            <div key={d.date.toISOString()} className="flex-1 flex flex-col items-center gap-1 group">
              <div
                className="w-full rounded-t bg-gradient-to-t from-indigo-600/80 to-emerald-400/80 group-hover:from-indigo-500 group-hover:to-emerald-300 transition-colors"
                style={{ height: `${Math.max(3, (d.revenue / maxDayRevenue) * 100)}%` }}
                title={`${formatDate(d.date)}: ${formatNaira(d.revenue)} from ${d.orders} order(s)`}
              />
              <span className="text-[8px] text-slate-600">{d.date.getDate()}</span>
            </div>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Status funnel */}
        <section className="glass-panel p-5 rounded-xl border border-slate-800/80 space-y-4">
          <h3 className="text-sm font-bold text-slate-200 flex items-center gap-1.5">
            <Package className="w-4 h-4 text-blue-400" />
            Order Pipeline
          </h3>
          <div className="space-y-3">
            {statusCounts.map(({ status, count }) => (
              <div key={status} className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-slate-400 font-medium">{prettifyStatus(status)}</span>
                  <span className="text-slate-300 font-bold">{count}</span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-900 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-blue-500 to-indigo-400"
                    style={{ width: `${Math.round((count / maxStatus) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Gateway split + ops */}
        <section className="glass-panel p-5 rounded-xl border border-slate-800/80 space-y-5">
          <h3 className="text-sm font-bold text-slate-200 flex items-center gap-1.5">
            <BatteryCharging className="w-4 h-4 text-emerald-400" />
            Payments & Operations
          </h3>

          <div className="grid grid-cols-2 gap-3">
            {gateways.map((g) => (
              <div key={g.gateway} className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                <span className="text-[10px] uppercase font-bold text-slate-500 block">{g.gateway}</span>
                <span className="text-sm font-extrabold text-slate-200 block">{formatNaira(g.amount)}</span>
                <span className="text-[10px] text-slate-500">{g.count} order(s)</span>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="flex items-center gap-2 p-2.5 rounded-lg bg-slate-950 border border-slate-800">
              <Wrench className="w-4 h-4 text-amber-400 shrink-0" />
              <div>
                <span className="block font-bold text-slate-200">
                  {repairRows.filter((r) => r.status !== 'completed').length}
                </span>
                <span className="text-[10px] text-slate-500">open repairs</span>
              </div>
            </div>
            <div className="flex items-center gap-2 p-2.5 rounded-lg bg-slate-950 border border-slate-800">
              <Sun className="w-4 h-4 text-yellow-400 shrink-0" />
              <div>
                <span className="block font-bold text-slate-200">
                  {solarRows.filter((s) => s.status !== 'commissioned').length}
                </span>
                <span className="text-[10px] text-slate-500">solar leads</span>
              </div>
            </div>
            <div className="flex items-center gap-2 p-2.5 rounded-lg bg-slate-950 border border-slate-800">
              <Repeat className="w-4 h-4 text-indigo-400 shrink-0" />
              <div>
                <span className="block font-bold text-slate-200">{formatNaira(tradeInValue)}</span>
                <span className="text-[10px] text-slate-500">{tradeInRows.length} trade-in(s)</span>
              </div>
            </div>
            <div className="flex items-center gap-2 p-2.5 rounded-lg bg-slate-950 border border-slate-800">
              <Laptop className="w-4 h-4 text-emerald-400 shrink-0" />
              <div>
                <span className="block font-bold text-slate-200">{productRows.length}</span>
                <span className="text-[10px] text-slate-500">catalog items</span>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Best sellers */}
      <section className="glass-panel rounded-xl border border-slate-800/80 overflow-hidden">
        <div className="p-5 border-b border-slate-800 bg-slate-900/40">
          <h3 className="text-sm font-bold text-slate-200 flex items-center gap-1.5">
            <TrendingUp className="w-4 h-4 text-emerald-400" />
            Best Sellers
          </h3>
        </div>
        {bestSellers.length === 0 ? (
          <p className="p-10 text-center text-sm text-slate-500">No paid orders yet.</p>
        ) : (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-950/70 border-b border-slate-800 text-slate-400 font-bold uppercase tracking-wider">
                <th className="p-4">Product</th>
                <th className="p-4">Units</th>
                <th className="p-4">Revenue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-850 text-slate-300">
              {bestSellers.map((p) => (
                <tr key={p.title} className="hover:bg-slate-900/30 transition-colors">
                  <td className="p-4 font-semibold text-slate-200">{p.title}</td>
                  <td className="p-4">{p.qty}</td>
                  <td className="p-4 font-bold text-emerald-400">{formatNaira(p.revenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <p className="text-[11px] text-slate-500">
        Revenue counts every order that is not <span className="text-slate-300">pending payment</span> or{' '}
        <span className="text-slate-300">cancelled</span>. Best sellers use the catalog prices stored on each order.
      </p>
    </div>
  );
}
