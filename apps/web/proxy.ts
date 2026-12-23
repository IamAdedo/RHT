import { NextResponse, type NextRequest } from 'next/server';
import { getSessionCookie } from 'better-auth/cookies';

/**
 * Proxy (formerly "middleware" — renamed in Next.js 16, runs on the Node runtime).
 *
 * Gates the customer account area: visitors without a session cookie are
 * redirected to `/login?redirect=<path>`. This is an optimistic check only
 * (cookie presence); the `/account` layout and API routes re-validate the
 * session against the database with Better Auth.
 */
export async function proxy(request: NextRequest) {
  const sessionCookie = getSessionCookie(request);

  if (!sessionCookie && request.nextUrl.pathname.startsWith('/account')) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = '/login';
    redirectUrl.search = '';
    redirectUrl.searchParams.set('redirect', request.nextUrl.pathname);
    return NextResponse.redirect(redirectUrl);
  }

  return NextResponse.next();
}

export const config = {
  // Run on everything except Next internals, the API, and static asset files.
  matcher: ['/((?!_next/static|_next/image|favicon.ico|api|.*\\.(?:svg|png|jpg|jpeg|webp|gif|ico)$).*)'],
};
