'use client';

import { ReactNode, createContext, useContext, useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import {
  LayoutDashboard, Tag, Star, Image as ImageIcon, UserCircle2, Gift, ConciergeBell, Flower2, Store, ClipboardCheck, Calculator, BookCheck, Hotel, Calendar, IndianRupee, Building2, LogOut, Loader2, AlertCircle,
  Sparkles, ClipboardList, Wrench, UtensilsCrossed, Settings, Users2,
  Receipt, BarChart3, Plus, FileText, Key, BookOpen, Menu, X, ExternalLink,
} from 'lucide-react';
import { useAuthStore, useAuthHydrated } from '@/store/auth';
import OnboardingWizard from "./OnboardingWizard";
import { pmsApi, isModuleEnabled, type PartnerConfig } from './pms-api';

interface NavItem {
  href: string;
  label: string;
  icon: any;
  module?: string;            // optional: only show if module enabled
  ownerOnly?: boolean;
  exact?: boolean;
  highlight?: boolean;        // primary action style
  group: string;              // sidebar section
}

const ALL_NAV: NavItem[] = [
  { href: '/partner/portal', label: 'Dashboard', icon: LayoutDashboard, exact: true, group: 'Operations' },
  { href: '/partner/portal/today', label: 'Today', icon: ClipboardList, group: 'Operations' },
  { href: '/partner/portal/walk-in', label: 'Walk-in booking', icon: Plus, highlight: true, module: 'walk_in', group: 'Operations' },
  { href: '/partner/portal/bookings', label: 'Bookings', icon: Calendar, group: 'Operations' },
  { href: '/partner/portal/inventory', label: 'Rooms & pods', icon: Hotel, group: 'Operations' },
  { href: '/partner/portal/hall-layout', label: 'Hall layout', icon: Hotel, group: 'Operations' },
  { href: '/partner/portal/calendar', label: 'Calendar', icon: Calendar, group: 'Operations' },
  { href: '/partner/portal/housekeeping', label: 'Housekeeping', icon: Wrench, module: 'housekeeping', group: 'Operations' },
  { href: '/partner/portal/pos', label: 'F&B POS', icon: UtensilsCrossed, module: 'fnb_pos', group: 'Food & Services' },
  { href: '/partner/portal/menu', label: 'Menu & outlets', icon: BookOpen, module: 'fnb_pos', group: 'Food & Services' },
  { href: '/partner/portal/services', label: 'Extras & services', icon: Sparkles, module: 'extra_services', group: 'Food & Services' },
  { href: '/partner/portal/spa', label: 'Spa', icon: Flower2, module: 'spa_services', group: 'Food & Services' },
  { href: '/partner/portal/outlets', label: 'Multi-outlet', icon: Store, module: 'multi_outlet', group: 'Food & Services' },
  { href: '/partner/portal/loyalty', label: 'Loyalty', icon: Gift, module: 'loyalty', group: 'Food & Services' },
  { href: '/partner/portal/concierge', label: 'Concierge', icon: ConciergeBell, module: 'concierge', group: 'Food & Services' },
  { href: '/partner/portal/employees', label: 'Employees', icon: Users2, ownerOnly: true, group: 'Finance & HR' },
  { href: '/partner/portal/attendance', label: 'Attendance', icon: ClipboardCheck, ownerOnly: true, group: 'Finance & HR' },
  { href: '/partner/portal/salary', label: 'Salary & payroll', icon: IndianRupee, ownerOnly: true, group: 'Finance & HR' },
  { href: '/partner/portal/expenses', label: 'Expenses', icon: Receipt, ownerOnly: true, group: 'Finance & HR' },
  { href: '/partner/portal/accounting', label: 'Accounting', icon: Calculator, ownerOnly: true, group: 'Finance & HR' },
  { href: '/partner/portal/statement', label: 'Daily statement', icon: BookCheck, ownerOnly: true, group: 'Finance & HR' },
  { href: '/partner/portal/earnings', label: 'Earnings', icon: IndianRupee, ownerOnly: true, group: 'Finance & HR' },
  { href: '/partner/portal/taxes', label: 'Taxes', icon: Receipt, ownerOnly: true, group: 'Finance & HR' },
  { href: '/partner/portal/rates', label: 'Rate plans', icon: BarChart3, module: 'corporate_rates', group: 'Setup' },
  { href: '/partner/portal/api-keys', label: 'OTA API keys', icon: Key, ownerOnly: true, group: 'Setup' },
  { href: '/partner/portal/reports', label: 'Reports', icon: FileText, module: 'advanced_reports', ownerOnly: true, group: 'Setup' },
  { href: '/partner/portal/staff', label: 'Staff', icon: Users2, ownerOnly: true, group: 'Setup' },
  { href: '/partner/portal/settings', label: 'Settings', icon: Settings, ownerOnly: true, group: 'Setup' },
];

const GROUP_ORDER = ['Operations', 'Food & Services', 'Finance & HR', 'Setup'] as const;

const TIER_LABEL: Record<string, string> = {
  homestay: 'Homestay',
  hostel: 'Hostel',
  budget_1_star: '1-star Budget',
  mid_2_star: '2-star Mid',
  standard_3_star: '3-star Standard',
  premium_4_star: '4-star Premium',
  luxury_5_star: '5-star Luxury',
  service_apartment: 'Service Apartment',
  pod_hotel: 'Pod Hotel',
};

// The layout renders the shell once, so the header, sidebar and partner config stay mounted while the
// owner moves between pages. A page that still wraps itself in <PortalShell> simply passes through.
const InsideShell = createContext(false);

export function PortalFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  if (pathname.startsWith('/partner/portal/login') || pathname.startsWith('/partner/portal/reset-password')) return <>{children}</>;
  return (
    <ShellFrame>
      <InsideShell.Provider value={true}>{children}</InsideShell.Provider>
    </ShellFrame>
  );
}

export default function PortalShell({ children }: { children: ReactNode }) {
  const inside = useContext(InsideShell);
  if (inside) return <>{children}</>;
  return <ShellFrame>{children}</ShellFrame>;
}

function ShellFrame({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, isAuthenticated, logout } = useAuthStore();
  const [checking, setChecking] = useState(true);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [config, setConfig] = useState<PartnerConfig | null>(null);
  const [navOpen, setNavOpen] = useState(false);
  const hydrated = useAuthHydrated();

  useEffect(() => { setNavOpen(false); }, [pathname]);
  useEffect(() => {
    if (!navOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setNavOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navOpen]);

  useEffect(() => {
    if (!hydrated) return;
    if (!isAuthenticated || !user) {
      router.replace('/partner/portal/login');
      return;
    }
    if (!['partner', 'admin', 'super_admin'].includes(user.role || '')) {
      router.replace('/partner/portal/login');
      return;
    }
    setChecking(false);
    // Load PMS config (tier + featuresEnabled)
    pmsApi.getConfig().then((res) => {
      if (res.data) {
        setConfig(res.data);
        const wc = (res.data.featuresEnabled as any)?.wizard_completed;
        if (wc === false || wc === undefined) setWizardOpen(true);
      }
    });
  }, [hydrated, isAuthenticated, user, router]);

  if (checking) {
    return (
      <main className="pp flex items-center justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-primary-600" />
      </main>
    );
  }

  const isOwner = config?.staffRole === 'owner';
  const visibleNav = ALL_NAV.filter((item) => {
    if (item.ownerOnly && !isOwner) return false;
    if (item.module && config && !isModuleEnabled(config, item.module)) return false;
    return true;
  });

  const displayName = [user?.firstName, user?.lastName].filter(Boolean).join(' ') || 'Partner';
  const initial = displayName.charAt(0).toUpperCase();
  const subtitle = config ? `${TIER_LABEL[config.tier] || config.tier}, ${config.staffRole.replace('_', ' ')}` : (user?.email || user?.phone || '');

  const navList = (
    <nav aria-label="Partner workspace">
      {GROUP_ORDER.map((groupName) => {
        const items = visibleNav.filter((i) => i.group === groupName);
        if (items.length === 0) return null;
        return (
          <div key={groupName}>
            <div className="pp-group">{groupName}</div>
            {items.map((item) => {
              const Icon = item.icon;
              const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={`pp-link${item.highlight && !active ? ' pp-link-cta' : ''}`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {item.label}
                </Link>
              );
            })}
          </div>
        );
      })}
    </nav>
  );

  const signOut = () => {
    logout();
    router.push('/partner/portal/login');
  };

  return (
    <>
      <div className="pp">
        {wizardOpen && <OnboardingWizard onDone={() => setWizardOpen(false)} />}
        <header className="pp-top">
          <div className="max-w-[1320px] mx-auto px-4 sm:px-6 h-[60px] flex items-center gap-3">
            <button
              type="button"
              className="lg:hidden -ml-1 p-2 rounded-lg text-[color:var(--pp-green)] hover:bg-[color:var(--pp-pale)]"
              aria-label="Open menu"
              aria-expanded={navOpen}
              onClick={() => setNavOpen(true)}
            >
              <Menu className="w-6 h-6" />
            </button>
            <Link href="/partner/portal" className="pp-logo">NAPLOO</Link>
            <span className="hidden sm:inline text-sm font-semibold text-[color:var(--pp-muted)] border-l border-[color:var(--pp-line)] pl-3">Partner workspace</span>
            <div className="ml-auto flex items-center gap-2 sm:gap-3">
              <Link href="/" className="hidden md:inline-flex items-center gap-1.5 text-sm font-semibold text-[color:var(--pp-green)] hover:underline">
                View site <ExternalLink className="w-3.5 h-3.5" />
              </Link>
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-full bg-[color:var(--pp-green)] text-white grid place-items-center font-bold text-sm" aria-hidden="true">{initial}</div>
                <div className="hidden sm:block min-w-0 leading-tight">
                  <div className="text-sm font-bold text-[color:var(--pp-ink)] truncate max-w-[180px]">{displayName}</div>
                  <div className="text-xs text-[color:var(--pp-muted)] truncate max-w-[180px]">{subtitle}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={signOut}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[color:var(--pp-line)] px-3 py-2 text-sm font-semibold text-[color:var(--pp-ink)] hover:bg-[color:var(--pp-pale)]"
              >
                <LogOut className="w-4 h-4" /> <span className="hidden sm:inline">Sign out</span>
              </button>
            </div>
          </div>
        </header>

        {navOpen && (
          <>
            <div className="pp-drawer-back lg:hidden" onClick={() => setNavOpen(false)} aria-hidden="true" />
            <div className="pp-drawer lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
              <div className="flex items-center justify-between mb-3">
                <span className="pp-logo">NAPLOO</span>
                <button type="button" className="p-2 rounded-lg hover:bg-[color:var(--pp-pale)]" aria-label="Close menu" onClick={() => setNavOpen(false)}>
                  <X className="w-6 h-6" />
                </button>
              </div>
              <div className="pp-side">{navList}</div>
            </div>
          </>
        )}

        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-6 grid lg:grid-cols-[264px_minmax(0,1fr)] gap-6 items-start">
          <aside className="hidden lg:block sticky top-[84px] max-h-[calc(100dvh-100px)] overflow-y-auto overscroll-contain">
            <div className="pp-side">{navList}</div>
          </aside>
          <section className="min-w-0">{children}</section>
        </div>
      </div>
    </>
  );
}

export function ErrorBanner({ message }: { message: string }) {
  return (
    <div className="flex items-center gap-2 text-red-700 text-sm bg-red-50 border border-red-200 rounded-xl p-3">
      <AlertCircle className="w-4 h-4 flex-shrink-0" />
      {message}
    </div>
  );
}
