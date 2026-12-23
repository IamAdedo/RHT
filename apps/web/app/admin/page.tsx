import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import { getDb } from '@riva/db';
import { user } from '@riva/db/schema';
import { eq } from 'drizzle-orm';

export default async function AdminIndex() {
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session?.user) {
    redirect('/login?redirect=/admin');
  }

  const db = getDb();
  const [dbUser] = await db
    .select({ role: user.role })
    .from(user)
    .where(eq(user.id, session.user.id))
    .limit(1);

  switch (dbUser?.role) {
    case 'repair_tech':
      redirect('/admin/repairs');
    case 'solar_manager':
      redirect('/admin/solar');
    default:
      // super_admin, admin, sales_manager
      redirect('/admin/dashboard');
  }
}
