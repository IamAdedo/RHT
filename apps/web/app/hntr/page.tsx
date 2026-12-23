'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AlertCircle, ArrowRight, Lock, LogIn, Mail, RefreshCw, ShieldCheck } from 'lucide-react';
import { authClient } from '@/lib/auth-client';
import { safeRedirect } from '@/lib/redirect';

const STAFF_ROLES = ['super_admin', 'sales_manager', 'repair_tech', 'solar_manager'];

function StaffEntrance() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectParam = searchParams.get('redirect');
  const redirectTo = safeRedirect(redirectParam, '/admin');

  const { data: session, isPending } = authClient.useSession();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const role = session?.user?.role ?? 'customer';
  const isStaff = STAFF_ROLES.includes(role);

  /** Marks this browser as being in staff mode and enters the console. */
  const enterConsole = () => {
    document.cookie = 'riva_staff=1; path=/; samesite=lax';
    router.replace(redirectTo);
    router.refresh();
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setError('Enter your email and password.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const { error: authError } = await authClient.signIn.email({ email, password });
      if (authError) throw new Error(authError.message || 'Unable to sign in.');
      // The session hook re-renders into the "enter console" card below.
    } catch (err: any) {
      setError(err?.message || 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setGoogleLoading(true);
    setError(null);
    try {
      const { error: authError } = await authClient.signIn.social({ provider: 'google', callbackURL: '/hntr' });
      if (authError) throw new Error(authError.message || 'Google sign-in is unavailable.');
    } catch (err: any) {
      setError(err?.message || 'Google sign-in is unavailable.');
      setGoogleLoading(false);
    }
  };

  const handleSignOut = async () => {
    await authClient.signOut();
    document.cookie = 'riva_staff=; path=/; max-age=0';
    router.refresh();
  };

  return (
    <div className="max-w-md mx-auto px-4 py-16 sm:px-6">
      <div className="text-center mb-8">
        <div className="w-14 h-14 rounded-full bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center mx-auto text-indigo-400 mb-3">
          <Lock className="w-7 h-7" />
        </div>
        <span className="text-xs font-bold uppercase text-indigo-400 tracking-wider">Restricted</span>
        <h1 className="text-2xl font-extrabold text-slate-100 mt-1">Staff Entrance</h1>
        <p className="text-sm text-slate-400 mt-2">
          RIVA HNTR staff only. Customers sign in{' '}
          <Link href="/login" className="text-indigo-400 hover:underline">
            here
          </Link>
          .
        </p>
      </div>

      <div className="glass-panel p-6 sm:p-8 rounded-2xl border border-slate-800/80 space-y-5">
        {error && (
          <div className="flex items-center gap-2 p-3.5 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {error}
          </div>
        )}

        {isPending ? (
          <div className="text-center py-10 text-sm text-slate-500">
            <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2" />
            Checking your session...
          </div>
        ) : session?.user ? (
          isStaff ? (
            <div className="space-y-5 text-center">
              <div className="w-14 h-14 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center mx-auto">
                <ShieldCheck className="w-7 h-7 text-emerald-400" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-200">{session.user.email}</p>
                <p className="text-[11px] uppercase font-bold text-indigo-300 tracking-wider mt-1">
                  {role.replace(/_/g, ' ')}
                </p>
              </div>
              <button
                onClick={enterConsole}
                className="w-full flex items-center justify-center gap-2 py-3 rounded-lg bg-indigo-500 hover:bg-indigo-600 text-white font-semibold transition-all cursor-pointer"
              >
                Enter staff console
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                onClick={handleSignOut}
                className="text-[11px] text-slate-500 hover:text-slate-300 transition-colors cursor-pointer"
              >
                Sign out
              </button>
            </div>
          ) : (
            <div className="space-y-4 text-center">
              <div className="w-14 h-14 rounded-full bg-amber-500/10 border border-amber-500/20 flex items-center justify-center mx-auto">
                <AlertCircle className="w-7 h-7 text-amber-400" />
              </div>
              <p className="text-sm text-slate-300">
                You&apos;re signed in as a <span className="font-bold">customer</span> account. This entrance needs a
                staff role.
              </p>
              <div className="flex flex-col gap-2">
                <Link
                  href="/account"
                  className="px-4 py-2.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 text-sm font-semibold hover:bg-slate-800 transition-colors"
                >
                  Go to my account
                </Link>
                <button
                  onClick={handleSignOut}
                  className="text-[11px] text-slate-500 hover:text-slate-300 transition-colors cursor-pointer"
                >
                  Sign out and use another account
                </button>
              </div>
            </div>
          )
        ) : (
          <>
            <button
              type="button"
              onClick={handleGoogle}
              disabled={googleLoading || loading}
              className="w-full flex items-center justify-center gap-2.5 py-2.5 rounded-lg bg-white text-slate-800 font-semibold text-sm hover:bg-slate-100 transition-colors disabled:opacity-60 cursor-pointer"
            >
              {googleLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
              Continue with Google
            </button>

            <div className="flex items-center gap-3">
              <div className="h-px flex-1 bg-slate-800" />
              <span className="text-[11px] uppercase font-semibold text-slate-500">or</span>
              <div className="h-px flex-1 bg-slate-800" />
            </div>

            <form onSubmit={handleSignIn} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-400 block">Work Email</label>
                <div className="relative">
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full text-sm bg-slate-900 border border-slate-800 rounded-lg py-2.5 pl-9 pr-4 text-slate-200 focus:outline-none focus:border-indigo-500"
                    required
                  />
                  <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-400 block">Password</label>
                <div className="relative">
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full text-sm bg-slate-900 border border-slate-800 rounded-lg py-2.5 pl-9 pr-4 text-slate-200 focus:outline-none focus:border-indigo-500"
                    required
                  />
                  <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || googleLoading}
                className="w-full flex items-center justify-center gap-2 py-3 rounded-lg bg-indigo-500 hover:bg-indigo-600 text-white font-semibold transition-all disabled:opacity-60 cursor-pointer"
              >
                {loading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    Signing in...
                  </>
                ) : (
                  <>
                    <LogIn className="w-4 h-4" />
                    Sign In
                  </>
                )}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}

export default function StaffEntrancePage() {
  return (
    <Suspense fallback={<div className="text-center py-24 text-slate-400">Loading staff entrance...</div>}>
      <StaffEntrance />
    </Suspense>
  );
}
