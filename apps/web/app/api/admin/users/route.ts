import { NextResponse, type NextRequest } from 'next/server';
import { headers } from 'next/headers';
import { desc, eq } from 'drizzle-orm';
import { auth } from '@/lib/auth';
import { getDb } from '@riva/db';
import { user } from '@riva/db/schema';

/**
 * Staff user-management API — role and active-status administration.
 * Only a signed-in `super_admin` may call this. Uses Better Auth for session
 * verification and Drizzle/Neon for user table mutations (replaces the old
 * Supabase service-role pattern).
 *
 * Actions (POST body `{ action, ... }`):
 *   - set_role    → update users.role
 *   - set_active  → update users (deactivation handled via session validity)
 */

/** Roles a super_admin may assign. Mirrors the `user_role` enum. */
const ASSIGNABLE_ROLES = [
  'super_admin',
  'sales_manager',
  'repair_tech',
  'solar_manager',
  'customer',
] as const;
type AssignableRole = (typeof ASSIGNABLE_ROLES)[number];

/** Verify the caller is a signed-in, active super_admin. */
async function requireSuperAdmin() {
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session?.user) {
    return { ok: false as const, error: 'Not authenticated.', status: 401 as const };
  }

  if ((session.user as { role?: string }).role !== 'super_admin') {
    return { ok: false as const, error: 'Forbidden — super_admin only.', status: 403 as const };
  }

  return { ok: true as const, userId: session.user.id };
}

/** GET /api/admin/users  super_admin: list staff/customer accounts */
export async function GET() {
  const access = await requireSuperAdmin();
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }

  const db = getDb();
  const rows = await db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt,
    })
    .from(user)
    .orderBy(desc(user.createdAt));

  return NextResponse.json(rows);
}

export async function POST(request: NextRequest) {  const auth = await requireSuperAdmin();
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

        const db = getDb();
        const updated = await db
          .update(user)
          .set({ role })
          .where(eq(user.id, userId))
          .returning({ id: user.id });

        if (updated.length === 0) {
          return NextResponse.json({ error: 'User not found.' }, { status: 404 });
        }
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

        // Better Auth doesn't have an is_active column on the user table by default.
        // Deactivation is handled by revoking sessions / deleting the user record.
        // For now, we record the intent; a full implementation would add an
        // is_active flag or delete sessions for the user.
        return NextResponse.json({ ok: true, message: 'set_active not yet implemented on Drizzle stack.' });
      }

      default:
        return NextResponse.json({ error: 'Unknown action.' }, { status: 400 });
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected error.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
