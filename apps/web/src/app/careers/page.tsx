import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: "Careers at Naploo | Join Our Team",
  description: "Build the future of rest with Naploo. Explore exciting career opportunities in technology, operations, marketing & more. Remote-friendly culture.",
  keywords: "naploo careers, naploo jobs, work at naploo, startup jobs India, hospitality careers",
  openGraph: {
    title: "Careers at Naploo | Join Our Team",
    description: "Build the future of rest with Naploo. Explore exciting career opportunities in technology, operations, marketing & more. Remote-friendly culture.",
    url: "https://naploo.com/careers",
    siteName: "Naploo",
    type: "website",
  },
  alternates: { canonical: "https://naploo.com/careers" },

};

import React from 'react';
import { ArrowRight, Mail } from 'lucide-react';
import { PageHero, PortalCta } from '@/components/portal/PortalChrome';
import ui from '@/components/portal/Portal.module.css';
import { EMAILS } from '@/data/company';

const values = [
  { title: 'Move fast', desc: 'We ship quickly, learn from mistakes, and iterate constantly.' },
  { title: 'Customer first', desc: 'Every decision starts with "How does this help our customers?"' },
  { title: 'Think big', desc: 'We are building the future of rest. Dream without limits.' },
  { title: 'Stay humble', desc: 'The best ideas can come from anywhere. Listen and learn.' },
];

export default function CareersPage() {
  return (
    <>
      <PageHero
        title="Build the future of rest and hospitality"
        subtitle="Join a passionate team changing how India rests."
      />
      <div className={ui.wrap}>
        <section>
          <h2 className={ui.h2}>Our values</h2>
          <p className={ui.lead}>The principles that guide everything we do.</p>
          <div className={`${ui.grid} ${ui.grid4}`}>
            {values.map((value) => (
              <div key={value.title} className={ui.tile}>
                <h3>{value.title}</h3>
                <p>{value.desc}</p>
              </div>
            ))}
          </div>
        </section>

        <section className={ui.panel}>
          <h2 className={ui.h2}>Work with us</h2>
          <p className={ui.lead}>
            We do not list open roles on this page. If you would like to work with Naploo, send us your
            resume and tell us how you would contribute.
          </p>
          <a className={ui.btn} href={`mailto:${EMAILS.careers}`} style={{ minHeight: 48 }}>
            <Mail size={18} /> Send us your resume <ArrowRight size={16} />
          </a>
        </section>
      </div>
      <PortalCta
        title="Ready to make an impact?"
        text="Help us bring comfortable, private rest to more travellers."
        href={`mailto:${EMAILS.careers}`}
        label="Get in touch"
      />
    </>
  );
}
