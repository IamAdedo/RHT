import { NextResponse, type NextRequest } from 'next/server';
import { headers } from 'next/headers';
import { auth } from '@/lib/auth';

/**
 * Sign the current user out. Invoked by the account shell's sign-out form
 * (`<form action="/auth/signout" method="post">`). Better Auth revokes the
 * session and clears its cookies, then we redirect home.
 */
export async function POST(request: NextRequest) {
  await auth.api.signOut({ headers: await headers() });
  const res = NextResponse.redirect(`${request.nextUrl.origin}/`, { status: 303 });
  // Leaving the console also drops the staff-mode marker.
  res.cookies.set('riva_staff', '', { path: '/', maxAge: 0 });
  return res;
}
