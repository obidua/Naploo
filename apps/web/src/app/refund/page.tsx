import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: "Refund & Cancellation Policy | Naploo",
  description: "Naploo refund and cancellation policy. Free cancellation up to 1 hour before booking. Full refund policy details.",
  keywords: "naploo refund, cancellation policy, booking cancellation",
  openGraph: {
    title: "Refund & Cancellation Policy | Naploo",
    description: "Naploo refund and cancellation policy. Free cancellation up to 1 hour before booking. Full refund policy details.",
    url: "https://naploo.com/refund",
    siteName: "Naploo",
    type: "website",
  },
  alternates: { canonical: "https://naploo.com/refund" },

};

import React from 'react';
import { Calendar, Clock, CheckCircle, XCircle, AlertCircle } from 'lucide-react';
import { PageHero, PortalCta } from '@/components/portal/PortalChrome';
import { EMAILS, PHONES } from '@/data/company';
import ui from '@/components/portal/Portal.module.css';
import s from './refund.module.css';

export default function RefundPage() {
  return (
    <>
      <PageHero title="Refund policy" subtitle="Cancellations and refunds for your Naploo bookings.">
        <p className={s.updated}>
          <Calendar size={16} aria-hidden="true" />
          Last updated: January 15, 2026
        </p>
      </PageHero>

      <div className={ui.wrap}>
        <div className={`${ui.grid} ${ui.grid3} ${s.summary}`}>
          <div className={ui.tile}>
            <CheckCircle size={28} className={s.good} aria-hidden="true" />
            <h3>Full Refund</h3>
            <p>Cancel 2+ hours before check-in</p>
          </div>
          <div className={ui.tile}>
            <AlertCircle size={28} className={s.mid} aria-hidden="true" />
            <h3>50% Refund</h3>
            <p>Cancel within 2 hours of check-in</p>
          </div>
          <div className={ui.tile}>
            <XCircle size={28} className={s.bad} aria-hidden="true" />
            <h3>No Refund</h3>
            <p>No-shows or post check-in</p>
          </div>
        </div>

        <div className={s.column}>
          <section className={s.card}>
            <h2>Cancellation Refunds</h2>
            <p>Our refund policy is designed to be fair to both guests and our partner properties:</p>
            <div className={s.tableWrap}>
              <table>
                <thead>
                  <tr>
                    <th>Cancellation Time</th>
                    <th>Refund Amount</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>More than 2 hours before check-in</td>
                    <td className={s.good}>100% refund</td>
                  </tr>
                  <tr>
                    <td>Within 2 hours of check-in</td>
                    <td className={s.mid}>50% refund</td>
                  </tr>
                  <tr>
                    <td>No-show (did not arrive)</td>
                    <td className={s.bad}>No refund</td>
                  </tr>
                  <tr>
                    <td>After check-in</td>
                    <td className={s.bad}>No refund</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section className={`${s.card} ${s.tint}`}>
            <h2>How to Cancel</h2>
            <ol>
              <li>Open the Naploo app or website</li>
              <li>Go to &quot;My Bookings&quot;</li>
              <li>Select the booking you want to cancel</li>
              <li>Click &quot;Cancel Booking&quot;</li>
              <li>Confirm the cancellation</li>
            </ol>
            <p>You&apos;ll receive a confirmation email with refund details (if applicable).</p>
          </section>

          <section className={s.card}>
            <h2>Refund Processing Time</h2>
            <p className={s.withIcon}>
              <Clock size={20} aria-hidden="true" />
              <span>
                Refunds are processed within <strong>3-5 business days</strong>. The amount will be credited to your original payment method:
              </span>
            </p>
            <ul>
              <li><strong>UPI:</strong> 24-48 hours</li>
              <li><strong>Credit/Debit Card:</strong> 5-7 business days</li>
              <li><strong>Net Banking:</strong> 3-5 business days</li>
              <li><strong>Wallets:</strong> 24-48 hours</li>
            </ul>
          </section>

          <section className={`${s.card} ${s.tint}`}>
            <h2>Special Circumstances</h2>
            <p>Full refunds may be issued regardless of timing for:</p>
            <ul>
              <li>Technical issues preventing access to your pod</li>
              <li>Pod not matching the description or unavailable</li>
              <li>Safety or hygiene concerns verified by our team</li>
              <li>Natural disasters or government-mandated restrictions</li>
            </ul>
            <p>Contact support within 24 hours of the incident with documentation.</p>
          </section>

          <section className={s.card}>
            <h2>Non-Refundable Items</h2>
            <ul>
              <li>Service fees (if applicable)</li>
              <li>Add-ons consumed or used</li>
              <li>Extended stay charges after check-in</li>
              <li>Damage charges (if any)</li>
            </ul>
          </section>

          <section className={`${s.card} ${s.tint}`}>
            <h2>Disputes</h2>
            <p>
              If you believe your refund was processed incorrectly, contact our support team within 30 days. Provide your booking ID, payment receipt, and details of your concern. We&apos;ll review and respond within 48 hours.
            </p>
          </section>

          <section className={s.card}>
            <h2>Contact Us</h2>
            <p>
              For refund-related queries, contact us at:<br />
              Email: <a href={`mailto:${EMAILS.support}`}>{EMAILS.support}</a><br />
              Phone: <a href={`tel:${PHONES.primaryRaw}`}>{PHONES.primary}</a> (Mon-Sat, 9AM-6PM IST)<br />
              Live Chat: Available 24/7 in the app
            </p>
          </section>
        </div>
      </div>

      <PortalCta
        title="Need help with a refund?"
        text="Our support team is here to help."
        href="/contact"
        label="Contact support"
      />
    </>
  );
}
