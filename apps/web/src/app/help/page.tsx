import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: "Help Center | Naploo Support",
  description: "Get help with Naploo. Booking assistance, account issues, refunds, and general support. 24/7 customer care.",
  keywords: "naploo help, customer support, booking help, naploo assistance",
  openGraph: {
    title: "Help Center | Naploo Support",
    description: "Get help with Naploo. Booking assistance, account issues, refunds, and general support. 24/7 customer care.",
    url: "https://naploo.com/help",
    siteName: "Naploo",
    type: "website",
  },
  alternates: { canonical: "https://naploo.com/help" },

};

import React from 'react';
import Link from 'next/link';
import { MessageCircle, Phone, Mail, Book, ChevronRight, HelpCircle, CreditCard, MapPin, Shield, Settings } from 'lucide-react';
import { PageHero, PortalCta } from '@/components/portal/PortalChrome';
import { EMAILS, PHONES, SOCIAL } from '@/data/company';
import ui from '@/components/portal/Portal.module.css';
import s from './help.module.css';

const helpCategories = [
  {
    icon: Book,
    title: 'Getting Started',
    desc: 'New to Naploo? Learn the basics',
    articles: ['How to create an account', 'Booking your first pod', 'Payment methods', 'App download links'],
  },
  {
    icon: MapPin,
    title: 'Bookings & Check-in',
    desc: 'Everything about your stay',
    articles: ['How to book a pod', 'Modifying your booking', 'Check-in process', 'Extending your stay'],
  },
  {
    icon: CreditCard,
    title: 'Payments & Refunds',
    desc: 'Billing and transaction help',
    articles: ['Payment options', 'Invoice download', 'Refund policy', 'Failed transaction help'],
  },
  {
    icon: Shield,
    title: 'Safety & Security',
    desc: 'Your safety is our priority',
    articles: ['Pod safety features', 'Emergency contacts', 'Lost items', 'Reporting issues'],
  },
  {
    icon: Settings,
    title: 'Account & Settings',
    desc: 'Manage your profile',
    articles: ['Update profile', 'Change password', 'Notification settings', 'Delete account'],
  },
  {
    icon: HelpCircle,
    title: 'Troubleshooting',
    desc: 'Common issues solved',
    articles: ['OTP not received', 'Can\'t unlock pod', 'App not working', 'Connectivity issues'],
  },
];

const popularArticles = [
  { title: 'How do I book a sleeping pod?' },
  { title: 'What is the cancellation policy?' },
  { title: 'How does the OTP lock work?' },
  { title: 'Can I extend my booking?' },
  { title: 'What amenities are included?' },
];

export default function HelpPage() {
  return (
    <>
      <PageHero
        title="How can we help?"
        subtitle="Find answers to common questions or get in touch with our support team."
      >
        <form action="/faqs" style={{display:'flex',gap:8,marginTop:20,maxWidth:580}}>
          <input name="q" aria-label="Search help articles" placeholder="Search booking, payment or check-in help" required style={{flex:1,minWidth:0,padding:'12px 16px',border:'1px solid #cdd6c7',borderRadius:9,background:'#fffdf8',fontSize:14}}/>
          <button type="submit" className={ui.btn}>Search</button>
        </form>
      </PageHero>

      <div className={ui.wrap}>
        <div className={s.contacts}>
          <a href={`tel:${PHONES.supportRaw}`}>
            <Phone size={18} aria-hidden="true" />
            {PHONES.support}
          </a>
          <a href={`mailto:${EMAILS.support}`}>
            <Mail size={18} aria-hidden="true" />
            {EMAILS.support}
          </a>
          <a href={SOCIAL.whatsapp} target="_blank" rel="noopener noreferrer">
            <MessageCircle size={18} aria-hidden="true" />
            WhatsApp
          </a>
        </div>

        <h2 className={ui.h2}>Browse by topic</h2>
        <p className={ui.lead}>Pick a topic to see what we can help with.</p>
        <div className={`${ui.grid} ${ui.grid3} ${s.topics}`}>
          {helpCategories.map((category) => (
            <div key={category.title} className={ui.tile}>
              <div className={s.topicHead}>
                <span className={s.icon}>
                  <category.icon size={22} aria-hidden="true" />
                </span>
                <div>
                  <h3>{category.title}</h3>
                  <p>{category.desc}</p>
                </div>
              </div>
              <ul className={s.articles}>
                {category.articles.map((article) => (
                  <li key={article}>
                    <ChevronRight size={16} aria-hidden="true" />
                    <Link href={`/faqs?q=${encodeURIComponent(article)}`}>{article}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <h2 className={ui.h2} style={{ marginTop: 40 }}>Popular articles</h2>
        <p className={ui.lead}>Quick answers are in our FAQs.</p>
        <div className={s.popular}>
          {popularArticles.map((article) => (
            <Link key={article.title} href="/faqs">
              {article.title}
              <ChevronRight size={18} aria-hidden="true" />
            </Link>
          ))}
        </div>
      </div>

      <PortalCta
        title="Still need help?"
        text="Our support team is available 24/7 to assist you."
        href="/contact"
        label="Contact support"
      />
    </>
  );
}
