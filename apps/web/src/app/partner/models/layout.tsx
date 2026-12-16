import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Partnership models for pod properties | Naploo',
  description: 'The ways a property can run pods on Naploo: own the pods, lease from Naploo, or let Naploo run them. See who owns what, who runs the property and how each booking is shared, with worked examples.',
  alternates: { canonical: 'https://naploo.com/partner/models' },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
