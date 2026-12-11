import type { Metadata } from 'next';
import { PHONES } from '@/data/company';

export const metadata: Metadata = {
  title: "Safety & Hygiene | Naploo Sleep Pods",
  description: "Naploo safety standards. Medical-grade sanitization, 24/7 security, emergency protocols, and hygiene certifications.",
  keywords: "naploo safety, pod hygiene, sleep pod safety, sanitization, 24/7 security",
  openGraph: {
    title: "Safety & Hygiene | Naploo Sleep Pods",
    description: "Naploo safety standards. Medical-grade sanitization, 24/7 security, emergency protocols, and hygiene certifications.",
    url: "https://naploo.com/safety",
    siteName: "Naploo",
    type: "website",
  },
  alternates: { canonical: "https://naploo.com/safety" },

};

import React from 'react';
import { Shield, AlertTriangle, Phone, Camera, Lock, Users, Heart, CheckCircle } from 'lucide-react';
import { PageHero, PortalCta } from '@/components/portal/PortalChrome';
import ui from '@/components/portal/Portal.module.css';
import s from './safety.module.css';

const safetyFeatures = [
  {
    icon: Lock,
    title: 'Secure OTP Access',
    desc: 'Each pod has a unique OTP lock system. Only you can access your pod with the code sent to your phone.',
  },
  {
    icon: Camera,
    title: 'CCTV Monitoring',
    desc: 'All common areas are monitored 24/7 by CCTV cameras. Privacy is maintained - no cameras inside pods.',
  },
  {
    icon: Users,
    title: 'On-site Staff',
    desc: 'Trained staff available at all locations to assist you and ensure a safe environment.',
  },
  {
    icon: AlertTriangle,
    title: 'Emergency Systems',
    desc: 'Emergency buttons in every pod and common area. Fire alarms and extinguishers installed.',
  },
  {
    icon: Shield,
    title: 'Background Verified',
    desc: 'All staff members undergo thorough background verification before joining.',
  },
  {
    icon: Heart,
    title: 'First Aid Ready',
    desc: 'First aid kits available at all locations. Staff trained in basic emergency response.',
  },
];

const safetyTips = [
  'Always use the OTP provided - never share it with anyone',
  'Lock your pod from inside when resting',
  'Keep valuables in the secure locker or with you',
  'Report any suspicious activity to staff immediately',
  'Familiarize yourself with emergency exits upon arrival',
  'Contact support if you face any issues during your stay',
];

const emergencyContacts = [
  { label: 'Naploo Helpline', number: PHONES.primary },
  { label: 'Police Emergency', number: '100' },
  { label: 'Ambulance', number: '102' },
  { label: 'Fire Emergency', number: '101' },
  { label: 'Women Helpline', number: '181' },
];

export default function SafetyPage() {
  return (
    <>
      <PageHero
        title="Rest easy, we've got you"
        subtitle="Your safety and comfort are our top priorities. Learn about the measures we take to ensure a secure experience."
      />

      <div className={ui.wrap}>
        <h2 className={ui.h2}>Safety features</h2>
        <p className={ui.lead}>Built-in security at every level</p>
        <div className={`${ui.grid} ${ui.grid3} ${s.cols}`}>
          {safetyFeatures.map((feature) => (
            <div key={feature.title} className={ui.tile}>
              <span className={s.icon}>
                <feature.icon size={22} aria-hidden="true" />
              </span>
              <h3 className={s.h3}>{feature.title}</h3>
              <p className={s.text}>{feature.desc}</p>
            </div>
          ))}
        </div>

        <div className={s.twoCol}>
          <section>
            <h2 className={ui.h2}>Safety tips</h2>
            <p className={ui.lead}>Follow these guidelines for a safe stay</p>
            <div className={ui.panel}>
              <ul className={s.tips}>
                {safetyTips.map((tip) => (
                  <li key={tip}>
                    <CheckCircle size={20} aria-hidden="true" />
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          <section>
            <h2 className={ui.h2}>Emergency contacts</h2>
            <p className={ui.lead}>Save these numbers for emergencies</p>
            <div className={s.contacts}>
              {emergencyContacts.map((contact) => (
                <a key={contact.label} href={`tel:${contact.number.replace(/\s+/g, '')}`}>
                  <span>
                    <Phone size={18} aria-hidden="true" />
                    {contact.label}
                  </span>
                  <strong>{contact.number}</strong>
                </a>
              ))}
            </div>
          </section>
        </div>
      </div>

      <PortalCta
        title="Have a safety concern?"
        text="Our team is available 24/7 to address any safety-related issues."
        href="/contact"
        label="Report an issue"
      />
    </>
  );
}
