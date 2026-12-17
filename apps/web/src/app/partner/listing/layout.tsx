import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'List your existing pods on Naploo | Listing partner | Naploo',
  description: 'Already have pods at your property? List them on Naploo and pay a platform fee of 18% only on the bookings Naploo brings you. No fee on your own bookings and no fixed term.',
  alternates: { canonical: 'https://naploo.com/partner/listing' },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
