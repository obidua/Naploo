import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Become a BIDUA pod distributor | Naploo',
  description: 'Sell BIDUA pods to hotels in your city and earn a share of Naploo\'s platform fee on the bookings of the pods you sold, for 5 years from install. See how the share is worked out.',
  alternates: { canonical: 'https://naploo.com/distributors' },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
