import { headers } from 'next/headers';
import { auth } from './auth';

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  role: string;
  phoneNumber?: string | null;
};

/** The current Better Auth session (or null) for server components/routes. */
export async function getSession() {
  return auth.api.getSession({ headers: await headers() });
}

/** Current user or null. */
export async function getSessionUser(): Promise<SessionUser | null> {
  const session = await getSession();
  return (session?.user as SessionUser | undefined) ?? null;
}

const STAFF_ROLES = ['super_admin', 'sales_manager', 'repair_tech', 'solar_manager'];

/**
 * Returns the signed-in user when they hold one of `roles` (default: any staff
 * role), otherwise throws an HttpError to be converted by the route handler.
 */
export async function requireStaff(roles: string[] = STAFF_ROLES): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) throw new HttpError(401, 'You must be signed in.');
  if (!roles.includes(user.role)) throw new HttpError(403, 'You do not have permission for this action.');
  return user;
}

export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) throw new HttpError(401, 'You must be signed in.');
  return user;
}

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}
