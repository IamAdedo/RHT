import type { Metadata } from 'next';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { LogOut, ShieldCheck } from 'lucide-react';
import { auth } from '@/lib/auth';
import { getDb } from '@riva/db';
import { user } from '@riva/db/schema';
import { eq } from 'drizzle-orm';
import AdminNav, { type StaffRole } from './AdminNav';

export const metadata: Metadata = {
  title: 'Staff Admin',
  description: 'RIVA HNTR Technologies staff administration console.',
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await auth.api.getSession({ headers: await headers() });

  // Belt-and-braces with the proxy gate: never render the console without a user.
  if (!session?.user) {
    redirect('/hntr?redirect=/admin');
  }

  const db = getDb();
  const [dbUser] = await db
    .select({ id: user.id, name: user.name, email: user.email, role: user.role })
    .from(user)
    .where(eq(user.id, session.user.id))
    .limit(1);

  // Customers (and anyone not found) have no access to the staff console.
  if (!dbUser || dbUser.role === 'customer') {
    redirect('/');
  }

  // Staff access is only active after entering through the dedicated /hntr
  // entrance. Signing in through the normal /login page keeps you in customer
  // mode, even with a staff role.
  const staffMode = (await cookies()).get('riva_staff')?.value === '1';
  if (!staffMode) {
    redirect('/hntr');
  }

  const role = dbUser.role as StaffRole;
  const roleLabel = role.replace(/_/g, ' ').toUpperCase();

  return (
    <div className="px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8">
        <span className="text-xs font-bold uppercase text-indigo-400 tracking-wider">Staff Console</span>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-100 mt-1">Admin Workspace</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Sidebar */}
        <aside className="lg:col-span-3 space-y-4 lg:sticky lg:top-24">
          <div className="glass-panel p-5 rounded-xl border border-slate-800/80">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-full bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center shrink-0 text-indigo-400">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-200 truncate">
                  {dbUser.name || 'Staff member'}
                </p>
                <p className="text-[11px] text-indigo-300 font-semibold tracking-wider truncate">{roleLabel}</p>
              </div>
            </div>
          </div>

          <div className="glass-panel p-3 rounded-xl border border-slate-800/80">
            <AdminNav role={role} />
          </div>

          <form action="/auth/signout" method="post">
            <button
              type="submit"
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-slate-900 hover:bg-rose-500/10 text-slate-300 hover:text-rose-400 border border-slate-800 hover:border-rose-500/30 text-sm font-medium transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              Sign out
            </button>
          </form>
        </aside>

        {/* Main content */}
        <main className="lg:col-span-9 min-w-0">{children}</main>
      </div>
    </div>
  );
}
