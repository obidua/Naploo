import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: "Apply | Naploo Partnership & Pod Ownership",
  description: "Apply to become a Naploo partner or pod owner. Submit your application and track its status.",
  keywords: "naploo partner application, pod owner application, naploo franchise",
  openGraph: {
    title: "Apply | Naploo Partnership & Pod Ownership",
    description: "Submit your partner or pod owner application to join the Naploo network.",
    url: "https://naploo.com/apply",
    siteName: "Naploo",
    type: "website",
  },
  alternates: { canonical: "https://naploo.com/apply" },
};

export default function ApplyLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
