'use client';

import { usePathname } from 'next/navigation';
import { PortalHeader, PortalFooter } from '@/components/portal/PortalChrome';
import MobileBottomNav from '@/components/layout/MobileBottomNav';

export default function LayoutWrapper({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isAuthPage = pathname === '/login' || pathname === '/signup';
  const isHomePage = pathname === '/';
  const isAdminPage = pathname?.startsWith('/admin');
  const isPartnerPortal = pathname?.startsWith('/partner/portal');
  const isEmbed = pathname?.startsWith('/embed');

  if (isHomePage) {
    return <><main>{children}</main><MobileBottomNav /></>;
  }

  if (isAuthPage || isAdminPage || isPartnerPortal || isEmbed) {
    return <>{children}</>;
  }

  return (
    <>
      <PortalHeader />
      <main className="min-h-screen pb-24 lg:pb-0">
        {children}
      </main>
      <PortalFooter />
      <MobileBottomNav />
    </>
  );
}
