import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: "Terms of Service | Naploo",
  description: "Naploo terms and conditions. Read our terms of service for using Naploo platform and booking sleep pods.",
  keywords: "naploo terms, terms of service, user agreement",
  openGraph: {
    title: "Terms of Service | Naploo",
    description: "Naploo terms and conditions. Read our terms of service for using Naploo platform and booking sleep pods.",
    url: "https://naploo.com/terms",
    siteName: "Naploo",
    type: "website",
  },
  alternates: { canonical: "https://naploo.com/terms" },

};

import React from 'react';
import { Calendar } from 'lucide-react';
import { PageHero } from '@/components/portal/PortalChrome';
import { COMPANY, EMAILS, ADDRESS } from '@/data/company';
import s from '../legal.module.css';

export default function TermsPage() {
  return (
    <>
      <PageHero title="Terms of service" subtitle="The terms that apply when you use Naploo.">
        <p className={s.updated}>
          <Calendar size={16} aria-hidden="true" />
          Last updated: January 15, 2026
        </p>
      </PageHero>

      <div className={s.layout}>
        <nav className={s.toc} aria-label="On this page">
          <h2>On this page</h2>
          <ol>
            <li><a href="#acceptance-of-terms">1. Acceptance of Terms</a></li>
            <li><a href="#description-of-service">2. Description of Service</a></li>
            <li><a href="#user-accounts">3. User Accounts</a></li>
            <li><a href="#booking-cancellation">4. Booking &amp; Cancellation</a></li>
            <li><a href="#user-conduct">5. User Conduct</a></li>
            <li><a href="#liability">6. Liability</a></li>
            <li><a href="#intellectual-property">7. Intellectual Property</a></li>
            <li><a href="#governing-law">8. Governing Law</a></li>
            <li><a href="#contact-us">9. Contact Us</a></li>
          </ol>
        </nav>

        <article className={s.article}>
<section id="acceptance-of-terms" className={s.section}>
            <h2>1. Acceptance of Terms</h2>
              <p>
                By accessing or using Naploo&apos;s services, website, or mobile application, you agree to be bound by these Terms of Service. If you do not agree to these terms, please do not use our services.
              </p>
              <p>
                These terms apply to all users of our platform, including guests, partners, and pod owners.
              </p>
            </section>

<section id="description-of-service" className={s.section}>
            <h2>2. Description of Service</h2>
              <p>
                Naploo provides a platform for booking private sleeping pods at various locations across India. Our services include:
              </p>
              <ul>
                <li>Online booking of sleeping pods</li>
                <li>Secure access via OTP-based entry systems</li>
                <li>In-pod amenities management</li>
                <li>Customer support services</li>
              </ul>
            </section>

<section id="user-accounts" className={s.section}>
            <h2>3. User Accounts</h2>
              <p>
                To use our services, you must create an account with accurate information. You are responsible for:
              </p>
              <ul>
                <li>Maintaining the confidentiality of your account credentials</li>
                <li>All activities that occur under your account</li>
                <li>Notifying us immediately of any unauthorized use</li>
                <li>Ensuring your contact information is current</li>
              </ul>
            </section>

<section id="booking-cancellation" className={s.section}>
            <h2>4. Booking & Cancellation</h2>
              <p>
                <strong>Booking:</strong> All bookings are subject to availability and confirmation. Prices are displayed inclusive of applicable taxes.
              </p>
              <p>
                <strong>Cancellation Policy:</strong>
              </p>
              <ul>
                <li>Full refund for cancellations 2+ hours before check-in time</li>
                <li>50% refund for cancellations within 2 hours of check-in</li>
                <li>No refund for no-shows or post check-in cancellations</li>
              </ul>
            </section>

<section id="user-conduct" className={s.section}>
            <h2>5. User Conduct</h2>
              <p>
                When using our pods, you agree to:
              </p>
              <ul>
                <li>Use the pod only for its intended purpose (rest and relaxation)</li>
                <li>Not engage in any illegal activities</li>
                <li>Not damage or vandalize the pod or its amenities</li>
                <li>Not smoke or consume alcohol/drugs inside the pod</li>
                <li>Not exceed the maximum occupancy (1 person per single pod)</li>
                <li>Vacate the pod at the end of your booking period</li>
              </ul>
            </section>

<section id="liability" className={s.section}>
            <h2>6. Liability</h2>
              <p>
                Naploo strives to provide safe and comfortable pods. However:
              </p>
              <ul>
                <li>We are not liable for loss or theft of personal belongings</li>
                <li>Users are responsible for their own health and safety</li>
                <li>We are not liable for technical failures beyond our control</li>
                <li>Maximum liability is limited to the booking amount paid</li>
              </ul>
              <p>
                Pod owners: any share of revenue shown on our platform is illustrative and not a guarantee. Revenue depends on market conditions and bookings. Naploo and BIDUA Industries are not liable for business loss, lack of bookings, natural calamities or other events outside their control. Pods leased to BIDUA Industries are not returned before the end of the term. If the company is in loss and chooses to return pods, that is its own separate decision.
              </p>
            </section>

<section id="intellectual-property" className={s.section}>
            <h2>7. Intellectual Property</h2>
              <p>
                All content, trademarks, and intellectual property on our platform are owned by Naploo (BIDUA Industries Pvt Ltd). Unauthorized use is prohibited.
              </p>
            </section>

<section id="governing-law" className={s.section}>
            <h2>8. Governing Law</h2>
              <p>
                These terms are governed by the laws of India. Any disputes shall be subject to the exclusive jurisdiction of competent courts in Noida, Uttar Pradesh, India. All prices and transactions on this platform are denominated in Indian Rupees (INR / ₹).
              </p>
            </section>

<section id="contact-us" className={s.section}>
            <h2>9. Contact Us</h2>
              <p>
                For questions about these Terms of Service, please contact us at:<br />
                Email: <a href={`mailto:${EMAILS.support}`}>{EMAILS.support}</a><br />
                Address: {COMPANY.legalName}, {ADDRESS.full}<br />
                GSTIN: {COMPANY.gstin}
              </p>
            </section>
        </article>
      </div>
    </>
  );
}
