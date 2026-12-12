'use client';

import React, { useEffect, useState } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import { PageHero, PortalCta } from '@/components/portal/PortalChrome';
import ui from '@/components/portal/Portal.module.css';
import s from './faqs.module.css';

const faqCategories = [
  {
    name: 'Booking & Reservations',
    faqs: [
      {
        q: 'How do I book a sleeping pod?',
        a: 'You can book a pod through our website or mobile app. Simply search for pods near your location, select your preferred pod, choose your duration (1-12 hours), and complete the payment. You\'ll receive an OTP for access instantly.',
      },
      {
        q: 'Can I book a pod for someone else?',
        a: 'Yes! During booking, you can enter the guest\'s phone number. The access OTP will be sent to their phone. This is perfect for booking for family members or colleagues.',
      },
      {
        q: 'What is the minimum booking duration?',
        a: 'Our minimum booking duration is 1 hour. You can book for up to 12 hours at a time. Need more time? You can extend your stay through the app.',
      },
      {
        q: 'Can I extend my booking?',
        a: 'Yes, you can extend your stay through the app with just one tap, subject to availability. You\'ll be charged the regular hourly rate for the extension.',
      },
      {
        q: 'How far in advance can I book?',
        a: 'You can book up to 30 days in advance. For instant bookings, simply check real-time availability and book on the go.',
      },
    ],
  },
  {
    name: 'Payments & Pricing',
    faqs: [
      {
        q: 'What payment methods do you accept?',
        a: 'We accept UPI (GPay, PhonePe, Paytm), credit/debit cards (Visa, Mastercard, RuPay), net banking, and popular wallets. All payments are securely processed.',
      },
      {
        q: 'Are there any hidden charges?',
        a: 'No hidden charges! The price displayed includes all taxes. What you see is what you pay. Optional add-ons like meals or premium WiFi are clearly marked.',
      },
      {
        q: 'How do I get an invoice?',
        a: 'Invoices are automatically sent to your registered email after checkout. You can also download invoices from the "My Bookings" section in the app.',
      },
      {
        q: 'What is your refund policy?',
        a: 'Full refund for cancellations made 2+ hours before check-in. 50% refund for cancellations within 2 hours. No refund for no-shows or cancellations after check-in time.',
      },
    ],
  },
  {
    name: 'Check-in & Access',
    faqs: [
      {
        q: 'How do I access my pod?',
        a: 'After booking, you\'ll receive a unique OTP on your phone. Enter this code on the pod\'s keypad to unlock. The code is valid only for your booking duration.',
      },
      {
        q: 'What if I don\'t receive my OTP?',
        a: 'Check your SMS and app notifications. If still missing, use the "Resend OTP" option in the app. You can also contact our 24/7 support for immediate assistance.',
      },
      {
        q: 'Can I check in early?',
        a: 'Early check-in depends on availability. If the pod is free before your slot, you can request early access. Additional charges may apply.',
      },
      {
        q: 'What happens if I\'m late?',
        a: 'Your booking remains valid. However, if you\'re more than 30 minutes late without notifying us, the booking may be cancelled with no refund.',
      },
    ],
  },
  {
    name: 'Pod Features & Amenities',
    faqs: [
      {
        q: 'What amenities are included?',
        a: 'All pods include: climate control (AC), USB charging, fresh linens, reading light, and secure lock. Premium pods add WiFi, smart TV, enhanced lighting, and more.',
      },
      {
        q: 'Are the pods cleaned between guests?',
        a: 'Absolutely! Every pod is thoroughly cleaned and sanitized after each guest. We use hospital-grade disinfectants and provide fresh linens for every booking.',
      },
      {
        q: 'Is there WiFi available?',
        a: 'Standard pods have basic WiFi at common areas. Premium and Luxury pods include high-speed in-pod WiFi. You can also add Premium WiFi as an add-on.',
      },
      {
        q: 'Can I store my luggage?',
        a: 'Most locations have secure luggage storage. Some premium pods include built-in lockers. Check specific location amenities during booking.',
      },
    ],
  },
  {
    name: 'Safety & Security',
    faqs: [
      {
        q: 'Are the pods safe?',
        a: 'Yes! Pods feature secure OTP locks, CCTV in common areas (not inside pods), emergency buttons, and 24/7 staff at most locations. Fire safety systems are installed.',
      },
      {
        q: 'What if there\'s an emergency?',
        a: 'Press the emergency button inside the pod or in common areas. Our staff will respond immediately. Emergency exits are clearly marked at all locations.',
      },
      {
        q: 'What about my belongings?',
        a: 'Pods have secure locks. We recommend carrying valuables with you. For luggage, use the secure storage facilities available at most locations.',
      },
      {
        q: 'Is my payment information secure?',
        a: 'We use bank-grade encryption and are PCI-DSS compliant. We never store your full card details. All transactions are processed through secure payment gateways.',
      },
    ],
  },
  {
    name: 'Account & App',
    faqs: [
      {
        q: 'How do I create an account?',
        a: 'Download our app or visit naploo.com. Sign up with your phone number - you\'ll receive an OTP to verify. That\'s it! No lengthy forms required.',
      },
      {
        q: 'Can I use Naploo without an account?',
        a: 'You need an account to book. It takes less than 30 seconds to create one with just your phone number.',
      },
      {
        q: 'How do I delete my account?',
        a: 'Go to Settings > Account > Delete Account in the app. Note: This action is permanent and will remove all your booking history.',
      },
    ],
  },
];

export default function FAQsPage() {
  const [searchTerm, setSearchTerm] = useState('');
  useEffect(() => { setSearchTerm(new URLSearchParams(window.location.search).get('q') || ''); }, []);
  const term = searchTerm.trim().toLowerCase();

  const groups = faqCategories
    .map((category) => ({
      ...category,
      faqs: category.faqs.filter(
        (faq) => term === '' || faq.q.toLowerCase().includes(term) || faq.a.toLowerCase().includes(term)
      ),
    }))
    .filter((category) => category.faqs.length > 0);

  return (
    <>
      <PageHero title="Frequently asked questions" subtitle="Find quick answers to common questions about Naploo.">
        <label className={s.search}>
          <Search size={18} aria-hidden="true" />
          <input
            type="text"
            placeholder="Search FAQs"
            aria-label="Search FAQs"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </label>
      </PageHero>

      <div className={ui.wrap}>
        {searchTerm && !faqCategories.some(c => c.faqs.some(f => `${f.q} ${f.a}`.toLowerCase().includes(searchTerm.toLowerCase()))) && <div className={ui.panel}><h2 className={ui.h2}>No matching answers</h2><p>Try a shorter search, or contact our team for help.</p><button type="button" className={ui.btn} onClick={()=>setSearchTerm('')}>Show all questions</button></div>}
        {groups.map((category) => (
          <section key={category.name} className={s.group}>
            <h2 className={ui.h2}>{category.name}</h2>
            <div className={s.list}>
              {category.faqs.map((faq) => (
                <details key={faq.q}>
                  <summary>
                    {faq.q}
                    <ChevronDown size={18} aria-hidden="true" />
                  </summary>
                  <p>{faq.a}</p>
                </details>
              ))}
            </div>
          </section>
        ))}
      </div>

      <PortalCta
        title="Still have questions?"
        text="Our support team is available 24/7 to help you."
        href="/contact"
        label="Contact support"
      />
    </>
  );
}
