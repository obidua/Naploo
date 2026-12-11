import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: "Press & Media | Naploo",
  description: "Naploo in the news. Press releases, media coverage, and brand assets. For press inquiries contact press@naploo.com.",
  keywords: "naploo press, naploo news, naploo media, press release",
  openGraph: {
    title: "Press & Media | Naploo",
    description: "Naploo in the news. Press releases, media coverage, and brand assets. For press inquiries contact press@naploo.com.",
    url: "https://naploo.com/press",
    siteName: "Naploo",
    type: "website",
  },
  alternates: { canonical: "https://naploo.com/press" },

};

import React from 'react';
import { Mail, Phone } from 'lucide-react';
import { PageHero } from '@/components/portal/PortalChrome';
import ui from '@/components/portal/Portal.module.css';
import { PHONES } from '@/data/company';

export default function PressPage() {
  return (
    <>
      <PageHero
        title="Press and media"
        subtitle="Reach our team for news, interviews and media resources about Naploo."
      />
      <div className={ui.wrap}>
        <section className={ui.panel}>
          <h2 className={ui.h2}>Media inquiries</h2>
          <p className={ui.lead}>
            For press inquiries, interviews, or media requests, please contact our communications team.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
            <a className={ui.btn} href="mailto:press@naploo.com" style={{ minHeight: 48 }}>
              <Mail size={18} /> press@naploo.com
            </a>
            <a className={ui.btnOutline} href={`tel:${PHONES.primaryRaw}`} style={{ minHeight: 48 }}>
              <Phone size={18} /> {PHONES.primary}
            </a>
          </div>
        </section>
      </div>
    </>
  );
}
