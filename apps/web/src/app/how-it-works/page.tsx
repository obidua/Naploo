import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: "How Naploo Works | Easy 3-Step Pod Booking",
  description: "Book a sleep pod in 3 simple steps: Search, Select, Sleep. Learn how Naploo makes hourly rest easy at airports, stations & hotels across India.",
  keywords: "how naploo works, pod booking process, book sleep pod, naploo tutorial, sleep pod guide",
  openGraph: {
    title: "How Naploo Works | Easy 3-Step Pod Booking",
    description: "Book a sleep pod in 3 simple steps: Search, Select, Sleep. Learn how Naploo makes hourly rest easy at airports, stations & hotels across India.",
    url: "https://naploo.com/how-it-works",
    siteName: "Naploo",
    type: "website",
  },
  alternates: { canonical: "https://naploo.com/how-it-works" },

};

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  ArrowRight, BedDouble, Bell, CalendarDays, Check, ChevronDown, CircleHelp, Clock3, EyeOff, KeyRound, Leaf,
  Lock, Mail, MapPin, MessageCircle, Phone, QrCode, Search, ShieldCheck, UserRound,
} from 'lucide-react';
import { PageHero, PortalCta } from '@/components/portal/PortalChrome';
import { EMAILS, PHONES } from '@/data/company';
import ui from '@/components/portal/Portal.module.css';
import s from './how.module.css';

const steps = [
  {
    number: '01',
    title: 'Download the App or Visit Website',
    description: 'Get the Naploo app from App Store or Google Play, or simply visit our website. Create your account in seconds with just your phone number.',
    details: [
      'Available on iOS and Android',
      'Quick OTP-based registration',
      'No lengthy forms or documents',
    ],
  },
  {
    number: '02',
    title: 'Search & Find Your Pod',
    description: 'Search for pods near your location - airports, railway stations, bus terminals, or city centers. Filter by amenities, price, and availability.',
    details: [
      'Real-time availability',
      'Filter by pod series & amenities',
      'View photos and reviews',
    ],
  },
  {
    number: '03',
    title: 'Select Duration & Book',
    description: 'Choose how long you need to rest - from 1 hour to 12 hours. Pay only for the time you use. Book instantly with multiple payment options.',
    details: [
      'Flexible 1-12 hour slots',
      'UPI, Cards, Wallets accepted',
      'Instant booking confirmation',
    ],
  },
  {
    number: '04',
    title: 'Get Your Access Code',
    description: 'Receive a unique OTP on your phone and email. This code is your key to unlock your private pod. Valid only for your booking duration.',
    details: [
      'Secure OTP access',
      'Valid for booking duration',
      'Emergency support available',
    ],
  },
  {
    number: '05',
    title: 'Check In & Enjoy',
    description: 'Head to your pod location, enter the OTP on the keypad, and step into your private space. Control everything from lights to AC with the in-pod panel.',
    details: [
      'Smart keypad entry',
      'In-pod control panel',
      'Fresh sanitized space',
    ],
  },
  {
    number: '06',
    title: 'Extend or Check Out',
    description: 'Need more time? Extend your stay with one tap in the app. When done, simply leave - the pod auto-locks. Rate your experience!',
    details: [
      'One-tap extension',
      'Auto check-out',
      'Rate & review',
    ],
  },
];

const faqs = [
  {
    question: 'What is a sleeping pod?',
    answer: 'A sleeping pod is a compact, private capsule designed for rest and relaxation. Our pods feature premium bedding, climate control, WiFi, charging ports, and entertainment options - everything you need for quality rest in a small footprint.',
  },
  {
    question: 'How much does it cost?',
    answer: 'Pricing starts at ₹150 per hour, varying by pod series and location. Premium pods with advanced features may cost more. You only pay for the hours you use.',
  },
  {
    question: 'Do I need to book in advance?',
    answer: 'No advance booking is required! You can book on the go based on real-time availability. However, for peak hours at popular locations, we recommend booking a few hours ahead.',
  },
  {
    question: 'Are the pods sanitized?',
    answer: 'Yes! Every pod is thoroughly sanitized after each use with hospital-grade disinfectants. Fresh linens and towels are provided for each guest. UV sanitization is done daily.',
  },
  {
    question: 'What amenities are included?',
    answer: 'Standard amenities include AC/climate control, high-speed WiFi, USB charging, fresh linens, and ambient lighting. Premium pods include smart TV, mini-fridge, noise cancellation, and more.',
  },
  {
    question: 'Can I extend my booking?',
    answer: 'Yes! You can extend your stay with one tap in the app, subject to availability. If the pod is booked after your slot, you\'ll receive a notification 15 minutes before checkout.',
  },
  {
    question: 'Is there luggage storage?',
    answer: 'Most locations have secure luggage storage facilities. Some premium pods come with built-in lockers. Check specific location amenities in the app.',
  },
  {
    question: 'What if I have an issue?',
    answer: 'Our 24/7 support team is always available. Use the in-app chat, call our helpline, or press the help button inside the pod. We typically resolve issues within minutes.',
  },
];

const stepIcons = [Search, BedDouble, CalendarDays, QrCode, Clock3, Clock3];

const overview = [
  { title: 'Search', text: 'Enter your location, dates and duration. Choose hourly or overnight stays.', image: '/pods/home/pod-outside.jpg' },
  { title: 'Choose', text: 'Explore available pods and pod hotels, check details, photos, amenities and price.', image: '/pods/home/pod-corridor.jpg' },
  { title: 'Book', text: 'Select your stay type and duration, then confirm and pay securely.', image: '/images/galaxy-pod.webp' },
  { title: 'Check in', text: 'Receive an OTP or digital access on your phone and use it at the property to check in.', image: '/images/space-pod.webp' },
  { title: 'Extend', text: 'Need more time? Extend your stay from My Bookings, subject to availability.', image: '/pods/home/pod-inside.jpg' },
];

const support = [
  { icon: CircleHelp, title: 'Guest FAQs', text: 'Quick answers about booking, check-in and stays.', href: '/faqs', label: 'View FAQs' },
  { icon: ShieldCheck, title: 'Safety at Naploo', text: 'A secure, guest-friendly environment.', href: '/safety', label: 'Learn about safety' },
  { icon: Lock, title: 'Privacy and comfort', text: 'Your space, your privacy. Designed for rest and peace of mind.', href: '/privacy', label: 'Our privacy policy' },
  { icon: KeyRound, title: 'Digital access / OTP', text: 'Easy, contactless access with an OTP or QR code.', href: '/help', label: 'Booking support' },
  { icon: CalendarDays, title: 'Cancellation help', text: 'Need to cancel or change your booking? Here is how.', href: '/refund', label: 'See cancellation options' },
];

const safetyPoints = [
  { icon: ShieldCheck, title: 'Support when you need it', text: 'Our support team is available around the clock.' },
  { icon: KeyRound, title: 'Secure access', text: 'OTP-based digital entry for a smooth check-in.' },
  { icon: Lock, title: 'Guest privacy', text: 'A personal, secure space for rest, work or travel breaks.' },
  { icon: EyeOff, title: 'Discreet and comfortable', text: 'A quiet, respectful environment for all travellers.' },
  { icon: Bell, title: 'Clean and well-maintained', text: 'Pods are sanitised after each use.' },
  { icon: Leaf, title: 'Thoughtful amenities', text: 'Wi-Fi, charging and lighting, depending on the property.' },
];

export default function HowItWorksPage() {
  return (
    <div className={ui.frame}>
      <PageHero
        title="How it works and support"
        subtitle="A simple guide to finding, booking and staying at Naploo sleep pods and pod hotels, plus help, FAQs and support."
        image="/pods/home/pod-corridor.jpg"
      >
        <form className={s.form} action="/search" method="get">
          <div className={s.tabs} role="radiogroup" aria-label="Stay type">
            <label>
              <input type="radio" name="mode" value="pods" defaultChecked />
              <span><Clock3 size={17} /> Hourly stays</span>
            </label>
            <label>
              <input type="radio" name="mode" value="rooms" />
              <span><BedDouble size={17} /> Overnight stays</span>
            </label>
          </div>
          <div className={s.search}>
            <label className={s.wide}>
              <MapPin size={20} />
              <span>
                <b>Where do you want to rest?</b>
                <input name="location" placeholder="City, airport, station or area" />
              </span>
            </label>
            <label>
              <CalendarDays size={20} />
              <span>
                <b>Check-in</b>
                <input type="date" name="checkIn" aria-label="Check-in date" />
              </span>
            </label>
            <label>
              <Clock3 size={20} />
              <span>
                <b>Duration</b>
                <select name="duration" defaultValue="3">
                  {[1, 2, 3, 4, 6, 8, 12].map((n) => (
                    <option key={n} value={n}>{n} {n === 1 ? 'hour' : 'hours'}</option>
                  ))}
                </select>
              </span>
            </label>
            <label>
              <UserRound size={20} />
              <span>
                <b>Guests</b>
                <select name="guests">
                  {[1, 2, 3, 4].map((n) => (
                    <option key={n} value={n}>{n} {n === 1 ? 'guest' : 'guests'}</option>
                  ))}
                </select>
              </span>
            </label>
            <button type="submit"><Search size={18} /> Search stays</button>
          </div>
        </form>
      </PageHero>

      <div className={ui.wrap}>
        <section>
          <h2 className={ui.h2}>How it works</h2>
          <p className={ui.lead}>Book and stay at Naploo in 5 simple steps.</p>
          <div className={s.steps}>
            {overview.map((step, i) => (
              <div key={step.title} className={s.step}>
                <div className={s.stepHead}><span className={s.num}>{i + 1}</span> {step.title}</div>
                <div className={s.stepImg}>
                  <Image src={step.image} alt="" fill sizes="(max-width: 700px) 100vw, 20vw" style={{ objectFit: 'cover' }} />
                </div>
                <p>{step.text}</p>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2 className={ui.h2}>In detail: step-by-step guide</h2>
          <p className={ui.lead}>Open a step to see what to expect.</p>
          <div className={s.detail}>
            {steps.map((step, i) => {
              const Icon = stepIcons[i] ?? Clock3;
              return (
                <details key={step.number}>
                  <summary>
                    <Icon size={20} />
                    {step.number.replace(/^0/, '')}. {step.title}
                    <ChevronDown className={s.chev} size={18} />
                  </summary>
                  <p>{step.description}</p>
                  <ul>
                    {step.details.map((d) => (
                      <li key={d}>{d}</li>
                    ))}
                  </ul>
                </details>
              );
            })}
          </div>
        </section>

        <section>
          <h2 className={ui.h2}>Get support and find answers</h2>
          <p className={ui.lead}>Everything you need for a smooth and safe stay.</p>
          <div className={`${ui.grid} ${ui.grid5}`}>
            {support.map(({ icon: Icon, title, text, href, label }) => (
              <Link key={title} href={href} className={s.supportCard}>
                <Icon size={28} />
                <h3>{title}</h3>
                <p>{text}</p>
                <span>{label} <ArrowRight size={15} /></span>
              </Link>
            ))}
          </div>
        </section>

        <section className={s.safety}>
          <div className={s.safetyImg}>
            <Image src="/pods/home/pod-inside.jpg" alt="Inside a Naploo sleep pod" fill sizes="(max-width: 1000px) 100vw, 40vw" style={{ objectFit: 'cover' }} />
          </div>
          <div>
            <h2>Safety, privacy and comfort</h2>
            <p>Designed for a better rest.</p>
            <div className={s.points}>
              {safetyPoints.map(({ icon: Icon, title, text }) => (
                <div key={title} className={s.point}>
                  <Icon size={22} />
                  <div><b>{title}</b><span>{text}</span></div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className={s.twoCol}>
          <div>
            <h2 className={ui.h2}>Guest FAQs</h2>
            <p className={ui.lead}>Common questions from our guests.</p>
            <div className={s.detail}>
              {faqs.map((faq) => (
                <details key={faq.question}>
                  <summary>{faq.question} <ChevronDown className={s.chev} size={18} /></summary>
                  <p>{faq.answer}</p>
                </details>
              ))}
            </div>
            <p style={{ marginTop: 14 }}>
              <Link className={ui.btnOutline} href="/faqs">View all FAQs <ArrowRight size={15} /></Link>
            </p>
          </div>
          <div>
            <h2 className={ui.h2}>Cancellation help</h2>
            <p className={ui.lead}>Plans changed? You can cancel or modify your booking.</p>
            <div className={s.cancelSteps}>
              <div className={ui.tile}><CalendarDays size={24} /><h3>Open My Bookings</h3><p>Go to your bookings in your Naploo account.</p></div>
              <div className={ui.tile}><Clock3 size={24} /><h3>Cancel or reschedule</h3><p>Choose to cancel or change your stay, if eligible.</p></div>
              <div className={ui.tile}><Check size={24} /><h3>Get a confirmation</h3><p>Receive an email and app update.</p></div>
            </div>
            <div className={s.note}>
              <CircleHelp size={18} />
              <span>Cancellation eligibility, refund amount and timelines may vary by property, stay type and rate plan. Check the policy on the property or booking details page.</span>
            </div>
            <p style={{ marginTop: 14 }}>
              <Link className={ui.btnOutline} href="/refund">Cancellation and refund policy <ArrowRight size={15} /></Link>
            </p>
          </div>
        </section>

        <section>
          <h2 className={ui.h2}>Contact support</h2>
          <p className={ui.lead}>Our team is here to help.</p>
          <div className={s.contacts}>
            <a href={`tel:${PHONES.supportRaw}`}><Phone size={24} /><b>Call us</b><span>{PHONES.support}</span></a>
            <Link href="/contact"><MessageCircle size={24} /><b>Send us a message</b><span>Use the contact form and we will get back to you.</span></Link>
            <a href={`mailto:${EMAILS.support}`}><Mail size={24} /><b>Email us</b><span>{EMAILS.support}</span></a>
          </div>
        </section>

        <section className={s.app}>
          <div>
            <h2>Get the Naploo app</h2>
            <p>Book sleep pods and pod hotels anytime, anywhere.</p>
          </div>
          <Link className={ui.btn} href="/download">Download the app <ArrowRight size={16} /></Link>
        </section>
      </div>

      <PortalCta
        title="Ready to rest better?"
        text="Book sleep pods, capsule hotels and private pod rooms on Naploo today."
        href="/search?mode=pods"
        label="Search stays now"
      />
    </div>
  );
}
