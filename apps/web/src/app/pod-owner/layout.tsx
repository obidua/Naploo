import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: "Own BIDUA Sleep Pods | Pod Owner Program | Naploo",
  description: "Buy BIDUA sleeping pods and lease them for use at partner locations under a lease and sublease agreement of up to 5 years. You receive an agreed share of booking revenue while the pods are in service. No income is guaranteed.",
  keywords: "buy sleep pods, own sleeping pods, pod owner, BIDUA pods, pod lease India",
  openGraph: {
    title: "Own BIDUA Sleep Pods | Pod Owner Program | Naploo",
    description: "Buy BIDUA sleeping pods and lease them for use at partner locations. Revenue share depends on bookings and is not guaranteed.",
    url: "https://naploo.com/pod-owner",
    siteName: "Naploo",
    type: "website",
  },
  alternates: { canonical: "https://naploo.com/pod-owner" },

};

export default function PodOwnerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
