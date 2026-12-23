'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ShoppingCart,
  Laptop,
  ShieldAlert,
  Cpu,
  Sun,
  UserCircle,
  LogIn,
  Repeat,
  Menu,
  X,
} from 'lucide-react';
import { useCartStore } from '@/lib/store/cartStore';
import { authClient } from '@/lib/auth-client';

export default function Header() {
  const pathname = usePathname();
  const cartItems = useCartStore((state) => state.items);
  const [mounted, setMounted] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  // Better Auth session hook (cookie-based, same origin).
  const { data: session } = authClient.useSession();
  const isAuthed = !!session?.user;

  // Prevent hydration mismatch on the auth/cart widgets.
  useEffect(() => {
    setMounted(true);
  }, []);

  // Close the mobile menu whenever the route changes.
  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  const totalCartItems = cartItems.reduce((acc, item) => acc + item.quantity, 0);

  const navLinks = [
    { name: 'Shop', href: '/shop', icon: Cpu },
    { name: 'Repairs & Servicing', href: '/repairs', icon: Laptop },
    { name: 'Solar Energy', href: '/solar', icon: Sun },
    { name: 'Trade-In', href: '/trade-in', icon: Repeat },
    { name: 'Track Order', href: '/track', icon: ShieldAlert },
  ];

  const accountHref = isAuthed ? '/account' : '/login';
  const accountLabel = isAuthed ? 'Account' : 'Login';

  return (
    <header className="sticky top-0 z-40 w-full glass-panel border-b border-slate-800/80">
      <div className="px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between gap-2">
          {/* Logo */}
          <div className="flex items-center min-w-0">
            <Link
              href="/"
              className="flex items-center gap-2 font-bold text-lg sm:text-xl text-transparent bg-clip-text bg-gradient-to-r from-blue-400 via-indigo-400 to-emerald-400 hover:opacity-90 transition-opacity truncate"
            >
              <Laptop className="w-6 h-6 text-indigo-400 shrink-0" />
              <span className="truncate">RIVA HNTR</span>
            </Link>
          </div>

          {/* Desktop navigation */}
          <nav className="hidden lg:flex space-x-1">
            {navLinks.map((link) => {
              const Icon = link.icon;
              const isActive = pathname === link.href || pathname.startsWith(`${link.href}/`);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-indigo-500/10 text-indigo-300 border border-indigo-500/20'
                      : 'text-slate-300 hover:bg-slate-800/60 hover:text-white border border-transparent'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {link.name}
                </Link>
              );
            })}
          </nav>

          {/* Right actions */}
          <div className="flex items-center gap-2 sm:gap-4">
            {/* Account / Login */}
            {mounted && (
              <Link
                href={accountHref}
                className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1.5 rounded border transition-all ${
                  isAuthed
                    ? 'bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-300 border-indigo-500/20'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700 hover:border-slate-600'
                }`}
              >
                {isAuthed ? <UserCircle className="w-4 h-4" /> : <LogIn className="w-4 h-4" />}
                <span className="hidden sm:inline">{accountLabel}</span>
              </Link>
            )}

            {/* Staff entrance (desktop) */}
            <Link
              href="/hntr"
              className="hidden lg:inline-flex items-center text-xs font-semibold px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-all hover:border-slate-600"
            >
              Staff Portal
            </Link>

            {/* Cart */}
            <Link
              href="/cart"
              className="relative flex items-center p-2 rounded-full text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
              aria-label={`Cart (${totalCartItems} item${totalCartItems === 1 ? '' : 's'})`}
            >
              <ShoppingCart className="w-6 h-6" />
              {mounted && totalCartItems > 0 && (
                <span className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-indigo-500 text-[10px] font-bold text-white border-2 border-slate-900">
                  {totalCartItems}
                </span>
              )}
            </Link>

            {/* Mobile menu toggle */}
            <button
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              aria-label="Toggle navigation menu"
              aria-expanded={menuOpen}
              className="lg:hidden p-2 rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
            >
              {menuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile menu */}
      {menuOpen && (
        <nav className="lg:hidden border-t border-slate-800/80 bg-slate-950/95 backdrop-blur px-4 pb-5 pt-3 space-y-1 animate-fadeIn">
          {navLinks.map((link) => {
            const Icon = link.icon;
            const isActive = pathname === link.href || pathname.startsWith(`${link.href}/`);
            return (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMenuOpen(false)}
                className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-indigo-500/10 text-indigo-300 border border-indigo-500/20'
                    : 'text-slate-300 hover:bg-slate-800/60 hover:text-white border border-transparent'
                }`}
              >
                <Icon className="w-4 h-4" />
                {link.name}
              </Link>
            );
          })}

          <div className="pt-2 mt-2 border-t border-slate-800 flex flex-col gap-2">
            <Link
              href={accountHref}
              onClick={() => setMenuOpen(false)}
              className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-slate-300 hover:bg-slate-800"
            >
              {isAuthed ? <UserCircle className="w-4 h-4" /> : <LogIn className="w-4 h-4" />}
              {accountLabel}
            </Link>
            <Link
              href="/hntr"
              onClick={() => setMenuOpen(false)}
              className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-slate-300 hover:bg-slate-800"
            >
              Staff Portal
            </Link>
          </div>
        </nav>
      )}
    </header>
  );
}
