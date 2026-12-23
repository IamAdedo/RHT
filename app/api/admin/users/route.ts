import { NextResponse, type NextRequest } from 'next/server';
import { createServerSupabase } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { absoluteUrl } from '@/lib/siteConfig';

/**
 * Staff user-management API — the ONLY place the service-role key is used for
 * user mutations. Every request is verified server-side to originate from an
 * active `super_admin` before `supabaseAdmin` (service role) touches anything.
 *
 * Actions (POST body `{ action, ... }`):
 *   - invite      → inviteUserByEmail; role/name/phone ride in user_metadata so
 *                   the existing handle_new_user() trigger seeds the profile.
 *   - set_role    → update profiles.role (service role satisfies the B1 trigger).
 *   - set_active  → update profiles.is_active AND ban/unban the auth user, so a
 *                   deactivation actually revokes sessions (RLS keys on role,
 *                   not is_active — banning is what cuts off token access).
 */

/** Roles a super_admin may assign. Mirrors the `user_role` enum (+ 'admin'). */
const ASSIGNABLE_ROLES = [
  'super_admin',
  'admin',
  'sales_manager',
  'repair_tech',
  'solar_manager',
  'customer',
] as const;
type AssignableRole = (typeof ASSIGNABLE_ROLES)[number];

// ~100 years — effectively permanent. Used to revoke a deactivated user's tokens.
const PERMA_BAN = '876000h';

/** Verify the caller is a signed-in, active super_admin. */
async function requireSuperAdmin() {
  const supabase = await createServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false as const, error: 'Not authenticated.', status: 401 as const };
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role, is_active')
    .eq('id', user.id)
    .single();

  if (!profile || profile.role !== 'super_admin' || !profile.is_active) {
    return { ok: false as const, error: 'Forbidden — super_admin only.', status: 403 as const };
  }

  return { ok: true as const, userId: user.id };
}

export async function POST(request: NextRequest) {
  const auth = await requireSuperAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const action = String(body.action || '');

  try {
    switch (action) {
      case 'invite': {
        const email = String(body.email || '').trim();
        const full_name = String(body.full_name || '').trim();
        const phone_number = String(body.phone_number || '').trim();
        const role = body.role as AssignableRole;

        if (!email || !full_name) {
          return NextResponse.json(
            { error: 'Email and full name are required.' },
            { status: 400 }
          );
        }
        if (!ASSIGNABLE_ROLES.includes(role)) {
          return NextResponse.json({ error: 'Invalid role.' }, { status: 400 });
        }

        const { data, error } = await supabaseAdmin.auth.admin.inviteUserByEmail(email, {
          data: { full_name, phone_number, role },
          redirectTo: absoluteUrl('/auth/callback'),
        });
        if (error) throw error;
        return NextResponse.json({ ok: true, userId: data.user?.id });
      }

      case 'set_role': {
        const userId = String(body.userId || '');
        const role = body.role as AssignableRole;

        if (!userId) {
          return NextResponse.json({ error: 'userId is required.' }, { status: 400 });
        }
        if (!ASSIGNABLE_ROLES.includes(role)) {
          return NextResponse.json({ error: 'Invalid role.' }, { status: 400 });
        }
        // Guard against locking everyone out: a super_admin can't demote themselves.
        if (userId === auth.userId && role !== 'super_admin') {
          return NextResponse.json(
            { error: 'You cannot remove your own super_admin role.' },
            { status: 400 }
          );
        }

        const { error } = await supabaseAdmin.from('profiles').update({ role }).eq('id', userId);
        if (error) throw error;
        return NextResponse.json({ ok: true });
      }

      case 'set_active': {
        const userId = String(body.userId || '');
        const is_active = Boolean(body.is_active);

        if (!userId) {
          return NextResponse.json({ error: 'userId is required.' }, { status: 400 });
        }
        if (userId === auth.userId && !is_active) {
          return NextResponse.json(
            { error: 'You cannot deactivate your own account.' },
            { status: 400 }
          );
        }

        const { error } = await supabaseAdmin
          .from('profiles')
          .update({ is_active })
          .eq('id', userId);
        if (error) throw error;

        // Ban/unban revokes or restores the auth user's sessions & tokens so a
        // deactivation immediately cuts off data access, not just the admin UI.
        const { error: banError } = await supabaseAdmin.auth.admin.updateUserById(userId, {
          ban_duration: is_active ? 'none' : PERMA_BAN,
        });
        if (banError) throw banError;

        return NextResponse.json({ ok: true });
      }

      default:
        return NextResponse.json({ error: 'Unknown action.' }, { status: 400 });
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected error.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
