import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Own your pods, pay a platform fee | Marketplace model | Naploo',
  description: 'Buy pods with your own money, run them at your property and list them on Naploo. The platform fee depends on where the booking came from: 15% for Naploo bookings and 10% for your own, for 5 years from install. See the full calculation.',
  alternates: { canonical: 'https://naploo.com/partner/marketplace' },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
