'use client';

import { ReactNode, useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import { LayoutDashboard, TrendingUp, Users, Package, Wallet, LogOut, Loader2, AlertCircle } from 'lucide-react';
import { useAuthStore } from '@/store/auth';
import { cn } from '@/lib/utils';
import { ROLE_LABEL, type TeamMe } from './api';

export default function TeamShell({ me, loading, error, children }: { me: TeamMe | null; loading: boolean; error: string; children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, isAuthenticated, logout } = useAuthStore();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!isAuthenticated || !user) { router.replace('/sales-team/portal/login'); return; }
    setReady(true);
  }, [isAuthenticated, user, router]);

  const role = me?.member?.role;
  // Coordinators and team leaders also see their team. Field executives do not have one.
  const nav = [
    { href: '/sales-team/portal', label: 'Dashboard', icon: LayoutDashboard, exact: true },
    { href: '/sales-team/portal/earnings', label: 'Commission', icon: TrendingUp },
    ...(role && role !== 'executive' ? [{ href: '/sales-team/portal/team', label: 'My team', icon: Users }] : []),
    { href: '/sales-team/portal/pods', label: 'Pods sold', icon: Package },
    { href: '/sales-team/portal/payouts', label: 'Payouts', icon: Wallet },
  ];

  if (!ready || loading) {
    return <main className="min-h-screen flex items-center justify-center bg-slate-50"><Loader2 className="w-7 h-7 animate-spin text-emerald-600" /></main>;
  }

  return (
    <main className="min-h-screen bg-slate-50 pt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-[240px_1fr] gap-6 py-6">
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="bg-white border border-gray-200 rounded-2xl p-4">
            <div className="mb-3">
              <div className="text-sm font-semibold text-slate-900 truncate">{me?.member?.name || [user?.firstName, user?.lastName].filter(Boolean).join(' ') || 'Team member'}</div>
              <div className="text-xs text-slate-500">{role ? ROLE_LABEL[role] : 'Sales team'}</div>
            </div>
            <nav className="space-y-1">
              {nav.map((item) => {
                const Icon = item.icon;
                const active = 'exact' in item && item.exact ? pathname === item.href : pathname.startsWith(item.href);
                return (
                  <Link key={item.href} href={item.href} className={cn('flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium transition-colors', active ? 'bg-emerald-50 text-emerald-700' : 'text-slate-600 hover:bg-slate-50')}>
                    <Icon className="w-4 h-4" /> {item.label}
                  </Link>
                );
              })}
              <button onClick={() => { logout(); router.push('/sales-team/portal/login'); }} className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-50">
                <LogOut className="w-4 h-4" /> Sign out
              </button>
            </nav>
          </div>
        </aside>
        <section>
          {error ? <Banner message={error} /> : !me?.member ? (
            <div className="bg-white border border-gray-200 rounded-2xl p-8 text-center">
              <h1 className="text-lg font-semibold text-slate-900">You are not on the sales team</h1>
              <p className="text-sm text-slate-500 mt-1">This number has not been added as a team member. Ask your manager or Naploo admin to add you.</p>
            </div>
          ) : children}
        </section>
      </div>
    </main>
  );
}

export function Banner({ message }: { message: string }) {
  return <div className="flex items-center gap-2 text-red-700 text-sm bg-red-50 border border-red-200 rounded-xl p-3"><AlertCircle className="w-4 h-4 flex-shrink-0" />{message}</div>;
}
