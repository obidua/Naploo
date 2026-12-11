import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: "Cookie Policy | Naploo",
  description: "Naploo cookie policy. Learn about how we use cookies on our website.",
  keywords: "naploo cookies, cookie policy",
  openGraph: {
    title: "Cookie Policy | Naploo",
    description: "Naploo cookie policy. Learn about how we use cookies on our website.",
    url: "https://naploo.com/cookies",
    siteName: "Naploo",
    type: "website",
  },
  alternates: { canonical: "https://naploo.com/cookies" },

};

import React from 'react';
import { Calendar } from 'lucide-react';
import { PageHero } from '@/components/portal/PortalChrome';
import s from '../legal.module.css';

export default function CookiesPage() {
  return (
    <>
      <PageHero title="Cookie policy" subtitle="How and why Naploo uses cookies.">
        <p className={s.updated}>
          <Calendar size={16} aria-hidden="true" />
          Last updated: January 15, 2026
        </p>
      </PageHero>

      <div className={s.layout}>
        <nav className={s.toc} aria-label="On this page">
          <h2>On this page</h2>
          <ol>
            <li><a href="#what-are-cookies">What Are Cookies?</a></li>
            <li><a href="#types-of-cookies-we-use">Types of Cookies We Use</a></li>
            <li><a href="#third-party-cookies">Third-Party Cookies</a></li>
            <li><a href="#managing-cookies">Managing Cookies</a></li>
            <li><a href="#cookie-duration">Cookie Duration</a></li>
            <li><a href="#contact-us">Contact Us</a></li>
          </ol>
        </nav>

        <article className={s.article}>
<section id="what-are-cookies" className={s.section}>
            <h2>What Are Cookies?</h2>
              <p>
                Cookies are small text files stored on your device when you visit our website. They help us provide you with a better experience by remembering your preferences and understanding how you use our platform.
              </p>
            </section>

<section id="types-of-cookies-we-use" className={s.section}>
            <h2>Types of Cookies We Use</h2>
              
              <div className={s.sub}>
                <div>
                  <h3>Essential Cookies</h3>
                  <p>
                    Required for the website to function. They enable basic features like page navigation, secure login, and booking functionality. Cannot be disabled.
                  </p>
                </div>

                <div>
                  <h3>Analytics Cookies</h3>
                  <p>
                    Help us understand how visitors interact with our website. We use this data to improve our services. Includes Google Analytics.
                  </p>
                </div>

                <div>
                  <h3>Functional Cookies</h3>
                  <p>
                    Remember your preferences (language, currency, recent searches) to provide a personalized experience.
                  </p>
                </div>

                <div>
                  <h3>Marketing Cookies</h3>
                  <p>
                    Used to deliver relevant ads and track ad campaign performance. You can opt out of these cookies.
                  </p>
                </div>
              </div>
            </section>

<section id="third-party-cookies" className={s.section}>
            <h2>Third-Party Cookies</h2>
              <p>We use cookies from these third parties:</p>
              <ul>
                <li><strong>Google Analytics:</strong> Website analytics</li>
                <li><strong>Google Ads:</strong> Advertising</li>
                <li><strong>Facebook Pixel:</strong> Social media advertising</li>
                <li><strong>Razorpay/Stripe:</strong> Payment processing</li>
                <li><strong>Intercom:</strong> Customer support chat</li>
              </ul>
            </section>

<section id="managing-cookies" className={s.section}>
            <h2>Managing Cookies</h2>
              <p>
                You can control cookies through your browser settings:
              </p>
              <ul>
                <li><strong>Chrome:</strong> Settings → Privacy and Security → Cookies</li>
                <li><strong>Firefox:</strong> Options → Privacy & Security → Cookies</li>
                <li><strong>Safari:</strong> Preferences → Privacy → Cookies</li>
                <li><strong>Edge:</strong> Settings → Cookies and site permissions</li>
              </ul>
              <p>
                Note: Disabling essential cookies may affect website functionality.
              </p>
            </section>

<section id="cookie-duration" className={s.section}>
            <h2>Cookie Duration</h2>
              <ul>
                <li><strong>Session Cookies:</strong> Deleted when you close your browser</li>
                <li><strong>Persistent Cookies:</strong> Remain for up to 2 years</li>
                <li><strong>Analytics Cookies:</strong> Typically 1-2 years</li>
              </ul>
            </section>

<section id="contact-us" className={s.section}>
            <h2>Contact Us</h2>
              <p>
                For questions about our Cookie Policy, contact us at:<br />
                Email: privacy@naploo.com<br />
                Address: BIDUA Industries Pvt Ltd, Delhi NCR, India
              </p>
            </section>
        </article>
      </div>
    </>
  );
}
