import type { ReactNode } from 'react';
import './portal-theme.css';
import { PortalFrame } from './_lib/PortalShell';

export const dynamic = 'force-dynamic';

export default function PartnerPortalLayout({ children }: { children: ReactNode }) {
  return <PortalFrame>{children}</PortalFrame>;
}
