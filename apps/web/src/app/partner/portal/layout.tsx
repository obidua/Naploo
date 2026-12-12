import type { ReactNode } from 'react';
import './portal-theme.css';

export const dynamic = 'force-dynamic';

export default function PartnerPortalLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
