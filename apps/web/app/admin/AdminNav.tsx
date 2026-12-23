'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BarChart3, Package, Layers, Wrench, Sun, Users, Repeat, ClipboardCheck, Activity, type LucideIcon } from 'lucide-react';

/** Staff roles that may reach the admin console (customers are excluded). */
export type StaffRole = 'super_admin' | 'sales_manager' | 'repair_tech' | 'solar_manager';

interface AdminSection {
  href: string;
  name: string;
  icon: LucideIcon;
  roles: StaffRole[];
}

/**
 * Single source of truth for admin navigation AND section access.
 * `super_admin` holds every privilege (sales, repairs, solar, users); the
 * other staff roles only see their own sections. The server layout guarantees
 * staff-only entry and each API route re-checks the role.
 */
export const ADMIN_SECTIONS: AdminSection[] = [
  { href: '/admin/dashboard', name: 'Dashboard', icon: BarChart3, roles: ['super_admin', 'sales_manager'] },
  { href: '/admin/sales', name: 'Sales', icon: Activity, roles: ['super_admin', 'sales_manager'] },
  { href: '/admin/inventory', name: 'Inventory', icon: Package, roles: ['super_admin', 'sales_manager'] },
  { href: '/admin/categories', name: 'Categories', icon: Layers, roles: ['super_admin', 'sales_manager'] },
  { href: '/admin/repairs', name: 'Repairs', icon: Wrench, roles: ['super_admin', 'repair_tech'] },
  { href: '/admin/solar', name: 'Solar', icon: Sun, roles: ['super_admin', 'solar_manager'] },
  { href: '/admin/trade-ins', name: 'Trade-Ins', icon: Repeat, roles: ['super_admin', 'sales_manager'] },
  { href: '/admin/reviews', name: 'Reviews', icon: ClipboardCheck, roles: ['super_admin'] },
  { href: '/admin/users', name: 'Users', icon: Users, roles: ['super_admin'] },
];

export default function AdminNav({ role }: { role: StaffRole }) {
  const pathname = usePathname();
  const sections = ADMIN_SECTIONS.filter((s) => s.roles.includes(role));

  return (
    <nav className="space-y-1">
      {sections.map((link) => {
        const Icon = link.icon;
        const isActive = pathname === link.href || pathname.startsWith(`${link.href}/`);
        return (
          <Link
            key={link.href}
            href={link.href}
            className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
              isActive
                ? 'bg-indigo-500/10 text-indigo-300 border border-indigo-500/20'
                : 'text-slate-300 hover:bg-slate-800/60 hover:text-white border border-transparent'
            }`}
          >
            <Icon className="w-4 h-4 shrink-0" />
            {link.name}
          </Link>
        );
      })}
    </nav>
  );
}
