import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: "Privacy Policy | Naploo",
  description: "Naploo privacy policy. Learn how we collect, use, and protect your personal information.",
  keywords: "naploo privacy policy, data protection, user privacy",
  openGraph: {
    title: "Privacy Policy | Naploo",
    description: "Naploo privacy policy. Learn how we collect, use, and protect your personal information.",
    url: "https://naploo.com/privacy",
    siteName: "Naploo",
    type: "website",
  },
  alternates: { canonical: "https://naploo.com/privacy" },

};

import React from 'react';
import { Calendar } from 'lucide-react';
import { PageHero } from '@/components/portal/PortalChrome';
import s from '../legal.module.css';

export default function PrivacyPage() {
  return (
    <>
      <PageHero title="Privacy policy" subtitle="How we collect, use and protect your information.">
        <p className={s.updated}>
          <Calendar size={16} aria-hidden="true" />
          Last updated: January 15, 2026
        </p>
      </PageHero>

      <div className={s.layout}>
        <nav className={s.toc} aria-label="On this page">
          <h2>On this page</h2>
          <ol>
            <li><a href="#introduction">Introduction</a></li>
            <li><a href="#information-we-collect">Information We Collect</a></li>
            <li><a href="#how-we-use-your-information">How We Use Your Information</a></li>
            <li><a href="#information-sharing">Information Sharing</a></li>
            <li><a href="#data-security">Data Security</a></li>
            <li><a href="#your-rights">Your Rights</a></li>
            <li><a href="#data-retention">Data Retention</a></li>
            <li><a href="#contact-us">Contact Us</a></li>
          </ol>
        </nav>

        <article className={s.article}>
<section id="introduction" className={s.section}>
            <h2>Introduction</h2>
              <p>
                Naploo (&quot;we,&quot; &quot;our,&quot; or &quot;us&quot;) is committed to protecting your privacy. This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you use our services.
              </p>
            </section>

<section id="information-we-collect" className={s.section}>
            <h2>Information We Collect</h2>
              <p><strong>Personal Information:</strong></p>
              <ul>
                <li>Name and contact information (phone, email)</li>
                <li>Payment information (processed securely via payment gateways)</li>
                <li>Booking history and preferences</li>
                <li>Device information and IP address</li>
                <li>Location data (with your permission)</li>
              </ul>
              <p><strong>Usage Information:</strong></p>
              <ul>
                <li>App usage patterns and preferences</li>
                <li>Search queries and booking behavior</li>
                <li>Feedback and support interactions</li>
              </ul>
            </section>

<section id="how-we-use-your-information" className={s.section}>
            <h2>How We Use Your Information</h2>
              <p>We use your information to:</p>
              <ul>
                <li>Process your bookings and payments</li>
                <li>Provide customer support</li>
                <li>Send booking confirmations and updates</li>
                <li>Improve our services and user experience</li>
                <li>Send promotional communications (with your consent)</li>
                <li>Ensure safety and security of our platform</li>
                <li>Comply with legal obligations</li>
              </ul>
            </section>

<section id="information-sharing" className={s.section}>
            <h2>Information Sharing</h2>
              <p>We may share your information with:</p>
              <ul>
                <li><strong>Partner Properties:</strong> To facilitate your booking</li>
                <li><strong>Service Providers:</strong> Payment processors, analytics, etc.</li>
                <li><strong>Legal Authorities:</strong> When required by law</li>
              </ul>
              <p>
                We do NOT sell your personal information to third parties.
              </p>
            </section>

<section id="data-security" className={s.section}>
            <h2>Data Security</h2>
              <p>
                We implement industry-standard security measures including encryption, secure servers, and regular security audits. However, no method of transmission over the internet is 100% secure.
              </p>
            </section>

<section id="your-rights" className={s.section}>
            <h2>Your Rights</h2>
              <p>You have the right to:</p>
              <ul>
                <li>Access your personal data</li>
                <li>Correct inaccurate data</li>
                <li>Request deletion of your data</li>
                <li>Opt-out of marketing communications</li>
                <li>Withdraw consent for data processing</li>
              </ul>
            </section>

<section id="data-retention" className={s.section}>
            <h2>Data Retention</h2>
              <p>
                We retain your data for as long as your account is active or as needed to provide services. Booking records are kept for 7 years for legal compliance. You can request deletion at any time.
              </p>
            </section>

<section id="contact-us" className={s.section}>
            <h2>Contact Us</h2>
              <p>
                For privacy-related questions or to exercise your rights, contact us at:<br />
                Email: privacy@naploo.com<br />
                Address: BIDUA Industries Pvt Ltd, Delhi NCR, India
              </p>
            </section>
        </article>
      </div>
    </>
  );
}
