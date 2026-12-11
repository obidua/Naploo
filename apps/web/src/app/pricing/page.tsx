'use client';

import React from 'react';
import Link from 'next/link';
import { Check, Clock, Coffee, Tv, Wifi } from 'lucide-react';
import { PageHero, PortalCta } from '@/components/portal/PortalChrome';
import ui from '@/components/portal/Portal.module.css';
import s from './pricing.module.css';

const pricingPlans = [
  {
    name: 'Standard Pod',
    series: 'Made in India T1',
    description: 'Perfect for quick naps and budget travelers',
    pricePerHour: 99,
    minHours: 1,
    features: [
      'Single comfortable bed',
      'Climate control (AC)',
      'USB charging ports',
      'Reading light',
      'Fresh linens',
      'Secure lock',
    ],
    popular: false,
  },
  {
    name: 'Premium Pod',
    series: 'Space Series',
    description: 'Enhanced comfort with smart features',
    pricePerHour: 149,
    minHours: 1,
    features: [
      'Premium memory foam bed',
      'Smart climate control',
      'High-speed WiFi',
      'HD Smart TV',
      'Multiple USB-C ports',
      'Ambient lighting',
      'Fresh linens and towel',
      'Bluetooth speaker',
    ],
    popular: true,
  },
  {
    name: 'Luxury Pod',
    series: 'Galaxy Series',
    description: 'Ultimate comfort for discerning travelers',
    pricePerHour: 249,
    minHours: 2,
    features: [
      'King-size premium bed',
      'Advanced climate control',
      'Ultra-fast WiFi',
      '4K Smart TV with Netflix',
      '65W fast charging',
      'Customizable RGB lighting',
      'Premium linens & amenities',
      'Noise cancellation',
      'Mini refrigerator',
      'Room service access',
    ],
    popular: false,
  },
];

const addOns = [
  { name: 'Meal Package', price: 149, icon: Coffee, desc: 'Breakfast/Snack combo' },
  { name: 'Late Checkout', price: 99, icon: Clock, desc: 'Extra 30 mins grace' },
  { name: 'Premium WiFi', price: 49, icon: Wifi, desc: '100 Mbps dedicated' },
  { name: 'Entertainment Pack', price: 79, icon: Tv, desc: 'Premium streaming access' },
];

const comparisons = [
  { feature: 'Privacy', naploo: 'Private pod', hotel: 'Shared walls', hostel: 'Shared dorm' },
  { feature: 'Minimum stay', naploo: '1 hour', hotel: '24 hours', hostel: '1 night' },
  { feature: 'Check-in', naploo: 'Instant OTP', hotel: 'Front desk', hostel: 'Front desk' },
];

const faqs = [
  { q: 'Are there any hidden charges?', a: 'No hidden charges. The price you see is what you pay. Taxes are included in all displayed prices.' },
  { q: 'Can I extend my booking?', a: 'Yes. You can extend your stay through the app at the same hourly rate, subject to availability.' },
  { q: 'What payment methods do you accept?', a: 'We accept UPI, credit and debit cards, net banking, and popular wallets like Paytm and PhonePe.' },
  { q: 'Is there a refund policy?', a: 'Full refund if cancelled 2 hours before booking. 50% refund for later cancellations. No-shows are non-refundable.' },
  { q: 'Are corporate or bulk discounts available?', a: 'Yes. Contact our sales team for corporate packages with up to 30% discount on regular prices.' },
];

export default function PricingPage() {
  return (
    <div>
      <PageHero
        title="Simple, transparent pricing"
        subtitle="Pay by the hour for the pod you choose, with no minimum night stays. All prices are in Indian Rupees (₹) and inclusive of applicable GST."
        image="/images/galaxy-pod.webp"
      >
        <div className={s.heroBtns}>
          <Link className={ui.btn} href="/pods">Find pods near you</Link>
          <Link className={ui.btnOutline} href="/contact">Contact sales</Link>
        </div>
      </PageHero>

      <div className={ui.wrap}>
        <section aria-labelledby="plans">
          <h2 id="plans" className={ui.h2}>Choose your pod</h2>
          <p className={ui.lead}>Hourly pricing across our pod series.</p>
          <div className={`${ui.grid} ${ui.grid3} ${s.plans}`}>
            {pricingPlans.map((plan) => (
              <article key={plan.name} className={plan.popular ? `${s.plan} ${s.planPop}` : s.plan}>
                {plan.popular && <span className={s.flag}>Most popular</span>}
                <p className={s.series}>{plan.series}</p>
                <h3>{plan.name}</h3>
                <p className={s.desc}>{plan.description}</p>
                <p className={s.price}>
                  <strong>₹{plan.pricePerHour}</strong> <span>per hour</span>
                </p>
                <p className={s.min}>Minimum {plan.minHours} hour{plan.minHours > 1 ? 's' : ''}</p>
                <ul className={s.features}>
                  {plan.features.map((feature) => (
                    <li key={feature}><Check size={18} aria-hidden="true" /><span>{feature}</span></li>
                  ))}
                </ul>
                <Link href="/pods" className={plan.popular ? ui.btn : ui.btnOutline}>Book now</Link>
              </article>
            ))}
          </div>
        </section>

        <section aria-labelledby="addons">
          <h2 id="addons" className={ui.h2}>Optional add-ons</h2>
          <p className={ui.lead}>Enhance your stay with these extras.</p>
          <div className={`${ui.grid} ${ui.grid4}`}>
            {addOns.map((addon) => (
              <div key={addon.name} className={ui.tile}>
                <addon.icon size={26} aria-hidden="true" />
                <h3>{addon.name}</h3>
                <p>{addon.desc}</p>
                <p className={s.addPrice}>+₹{addon.price}</p>
              </div>
            ))}
          </div>
        </section>

        <section aria-labelledby="compare">
          <h2 id="compare" className={ui.h2}>How Naploo compares</h2>
          <p className={ui.lead}>A quick look at pods against traditional accommodation.</p>
          <div className={s.tableWrap}>
            <table className={s.table}>
              <thead>
                <tr>
                  <th scope="col">Feature</th>
                  <th scope="col">Naploo</th>
                  <th scope="col">Hotels</th>
                  <th scope="col">Hostels</th>
                </tr>
              </thead>
              <tbody>
                {comparisons.map((row) => (
                  <tr key={row.feature}>
                    <th scope="row">{row.feature}</th>
                    <td className={s.us}>{row.naploo}</td>
                    <td>{row.hotel}</td>
                    <td>{row.hostel}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section aria-labelledby="faq">
          <h2 id="faq" className={ui.h2}>Pricing questions</h2>
          <p className={ui.lead}>Answers about charges, payments and refunds.</p>
          <div className={s.faq}>
            {faqs.map((f) => (
              <details key={f.q}>
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </section>
      </div>

      <PortalCta title="Ready to book a pod?" text="Find sleep pods and pod hotels near you." href="/pods" label="Find pods near you" />
    </div>
  );
}
