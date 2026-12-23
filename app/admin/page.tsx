import { redirect } from 'next/navigation';
import { createServerSupabase } from '@/lib/supabase/server';

/**
 * Admin landing: send each staff member to their default console.
 * The admin layout already guarantees a signed-in, active, non-customer user.
 */
export default async function AdminIndex() {
  const supabase = await createServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login?redirect=/admin');
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single();

  switch (profile?.role) {
    case 'repair_tech':
      redirect('/admin/repairs');
    case 'solar_manager':
      redirect('/admin/solar');
    default:
      // super_admin, admin, sales_manager
      redirect('/admin/dashboard');
  }
}
