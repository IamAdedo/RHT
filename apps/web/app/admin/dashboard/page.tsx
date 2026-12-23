import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { desc } from 'drizzle-orm';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  ClipboardList,
  Laptop,
  Package,
  Sun,
  TrendingUp,
  Users,
  Wrench,
} from 'lucide-react';
import { auth } from '@/lib/auth';
import {
  getDb,
  orders,
  products,
  repairTickets,
  solarProjects,
  statusAuditLogs,
} from '@riva/db';
import { user as userTable } from '@riva/db/schema';
import { serializeAuditLog, serializeOrder } from '@/lib/serializers';
import { formatDate, formatNaira, prettifyStatus, statusTone } from '@/lib/format';
import OrderTable from './OrderTable';

export const dynamic = 'force-dynamic';

const ORDER_STATUSES = [
  'pending_payment',
  'payment_verified',
  'processing',
  'out_for_delivery',
  'ready_for_pickup',
  'completed',
  'cancelled',
] as const;

export default async function AdminDashboard() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) redirect('/login?redirect=/admin/dashboard');

  const db = getDb();
  const [orderRows, productRows, repairRows, solarRows, auditRows, userRows] = await Promise.all([
    db.select().from(orders).orderBy(desc(orders.createdAt)).limit(200),
    db
      .select({
        id: products.id,
        title: products.title,
        stockQuantity: products.stockQuantity,
        isActive: products.isActive,
      })
      .from(products),
    db.select({ id: repairTickets.id, currentStatus: repairTickets.currentStatus }).from(repairTickets),
    db.select({ id: solarProjects.id, currentStatus: solarProjects.currentStatus }).from(solarProjects),
    db.select().from(statusAuditLogs).orderBy(desc(statusAuditLogs.createdAt)).limit(8),
    db.select({ id: userTable.id }).from(userTable),
  ]);

  const paidOrders = orderRows.filter(
    (o) => o.currentStatus !== 'pending_payment' && o.currentStatus !== 'cancelled'
  );
  const revenue = paidOrders.reduce((sum, o) => sum + Number(o.totalAmount), 0);
  const pendingPayments = orderRows.filter((o) => o.currentStatus === 'pending_payment').length;
  const lowStock = productRows.filter((p) => p.stockQuantity <= 2);
  const openRepairs = repairRows.filter((r) => r.currentStatus !== 'completed').length;
  const openSolar = solarRows.filter((s) => s.currentStatus !== 'commissioned').length;

  const statusCounts = ORDER_STATUSES.map((status) => ({
    status,
    count: orderRows.filter((o) => o.currentStatus === status).length,
  }));
  const maxStatusCount = Math.max(1, ...statusCounts.map((s) => s.count));

  const stats = [
    {
      label: 'Verified Revenue',
      value: formatNaira(revenue),
      hint: `${paidOrders.length} paid/enrolled order(s)`,
      icon: TrendingUp,
      tone: 'text-indigo-400',
    },
    {
      label: 'Orders',
      value: String(orderRows.length),
      hint: `${pendingPayments} awaiting payment`,
      icon: BarChart3,
      tone: 'text-blue-400',
    },
    {
      label: 'Catalog',
      value: String(productRows.length),
      hint: `${lowStock.length} low on stock`,
      icon: Package,
      tone: 'text-emerald-400',
    },
    {
      label: 'Open Repairs',
      value: String(openRepairs),
      hint: `${repairRows.length} tickets total`,
      icon: Wrench,
      tone: 'text-amber-400',
    },
    {
      label: 'Solar Leads',
      value: String(openSolar),
      hint: `${solarRows.length} projects total`,
      icon: Sun,
      tone: 'text-yellow-400',
    },
    {
      label: 'Accounts',
      value: String(userRows.length),
      hint: 'registered users',
      icon: Users,
      tone: 'text-fuchsia-400',
    },
  ];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-slate-800 pb-4">
        <div>
          <span className="text-[10px] uppercase font-bold text-indigo-400 tracking-wider">
            Operations Overview
          </span>
          <h2 className="text-xl font-extrabold text-slate-100 flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-indigo-400" />
            Admin Dashboard
          </h2>
        </div>
        <p className="text-xs text-slate-500">
          {formatDate(new Date())} · signed in as {session.user.email}
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <div key={s.label} className="glass-panel p-5 rounded-xl border border-slate-800/80">
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase font-bold text-slate-500 block">{s.label}</span>
                <Icon className={`w-5 h-5 ${s.tone}`} />
              </div>
              <p className={`text-2xl font-extrabold mt-2 ${s.tone}`}>{s.value}</p>
              <p className="text-[11px] text-slate-500 mt-0.5">{s.hint}</p>
            </div>
          );
        })}
      </div>

      {/* Status breakdown + activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-panel p-5 rounded-xl border border-slate-800/80 space-y-4">
          <h3 className="text-sm font-bold text-slate-200 flex items-center gap-1.5">
            <BarChart3 className="w-4 h-4 text-indigo-400" />
            Orders by Status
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
                    className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-400"
                    style={{ width: `${Math.round((count / maxStatusCount) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="glass-panel p-5 rounded-xl border border-slate-800/80 space-y-4">
          <h3 className="text-sm font-bold text-slate-200 flex items-center gap-1.5">
            <Activity className="w-4 h-4 text-emerald-400" />
            Recent Activity
          </h3>
          {auditRows.length === 0 ? (
            <p className="text-xs text-slate-500">No audit entries yet.</p>
          ) : (
            <ul className="space-y-3">
              {auditRows.map((log) => {
                const entry = serializeAuditLog(log);
                return (
                  <li key={entry.id} className="flex items-start justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[9px] uppercase font-bold text-slate-500 tracking-wider">
                          {entry.entity_type}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded border text-[9px] font-bold uppercase ${statusTone(entry.status)}`}
                        >
                          {prettifyStatus(entry.status)}
                        </span>
                      </div>
                      <p className="text-slate-400 truncate mt-0.5">{entry.notes || 'Status updated'}</p>
                    </div>
                    <span className="text-[10px] text-slate-600 shrink-0">
                      {formatDate(entry.created_at)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {/* Low stock alerts */}
      {lowStock.length > 0 && (
        <div className="glass-panel p-5 rounded-xl border border-amber-500/20 space-y-3">
          <h3 className="text-sm font-bold text-amber-300 flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4" />
            Low Stock Alerts
          </h3>
          <div className="flex flex-wrap gap-2">
            {lowStock.map((p) => (
              <span
                key={p.id}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-300"
              >
                <Laptop className="w-3 h-3" />
                {p.title}
                <span className="font-bold">{p.stockQuantity} left</span>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Orders CRUD table */}
      <div className="space-y-3">
        <h3 className="text-sm font-bold text-slate-200 flex items-center gap-1.5">
          <ClipboardList className="w-4 h-4 text-indigo-400" />
          Customer Orders
        </h3>
        <OrderTable initialOrders={orderRows.map(serializeOrder)} />
      </div>
    </div>
  );
}
