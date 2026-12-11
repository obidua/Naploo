import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: "List your property on Naploo | Pod hotels and pod properties",
  description: "Naploo lists properties with sleep pods, or pods plus private rooms. Apply to list your pod property.",
  keywords: "naploo partner, sleep pod franchise, pod hotel business",
  openGraph: {
    title: "List your property on Naploo | Pod hotels and pod properties",
    description: "Naploo lists properties with sleep pods, or pods plus private rooms. Apply to list your pod property.",
    url: "https://naploo.com/partner",
    siteName: "Naploo",
    type: "website",
  },
  alternates: { canonical: "https://naploo.com/partner" },

};

export default function PartnerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
