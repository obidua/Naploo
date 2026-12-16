'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useState } from 'react';
import {
  ArrowRight, BedDouble, Check, CheckCircle, Globe2, Headset, LayoutGrid, Megaphone,
  ShieldCheck, TrendingUp, Users, X, Zap,
} from 'lucide-react';
import { PageHero, PortalCta } from '@/components/portal/PortalChrome';
import ui from '@/components/portal/Portal.module.css';
import s from './partner.module.css';

const reasons = [
  { icon: TrendingUp, title: 'Higher occupancy', text: 'Reach an audience actively looking for pod stays.' },
  { icon: BedDouble, title: 'More from every square metre', text: 'Pods let you offer short and flexible stays alongside longer ones.' },
  { icon: Users, title: 'Targeted demand', text: 'Be found by travellers who prefer modern, compact and affordable stays.' },
  { icon: Megaphone, title: 'Visibility', text: 'Show your property to domestic and international travellers.' },
  { icon: Zap, title: 'Easy to get started', text: 'A simple, guided onboarding with a dedicated partner team.' },
  { icon: ShieldCheck, title: 'Trusted brand', text: 'List alongside verified pod and hybrid properties on Naploo.' },
];

const accepted = [
  {
    title: 'Pod-only property',
    text: 'A property with sleep pods only, such as a pod hotel, capsule hotel or pod hostel.',
    image: '/pods/home/pod-corridor.jpg',
    ok: true,
  },
  {
    title: 'Pods + private rooms',
    text: 'A property with sleep pods plus private rooms, such as a pod hotel with some private rooms.',
    image: '/pods/home/pod-inside.jpg',
    ok: true,
  },
  {
    title: 'Normal room-only hotel',
    text: 'Not accepted. Properties with only standard hotel rooms and no pods are not eligible yet.',
    image: '/images/naploo-lobby.webp',
    ok: false,
  },
];

const compare = [
  ['Property type', 'Pods only', 'Pods + private rooms'],
  ['Traveller segments', 'Budget, solo, business and transit travellers', 'Solo, couples, groups and business travellers'],
  ['Listing on Naploo', 'Pods tab', 'Pods tab, then Rooms tab'],
  ['Ideal for', 'Space optimisation, urban locations, transit hubs', 'City hotels, tourist areas, longer stays'],
];

const steps = [
  { title: 'Apply online', text: 'Share your property details and the number of pods you run.' },
  { title: 'Verification', text: 'Our partner team reviews your property and pod setup.' },
  { title: 'Set up your listing', text: 'Add photos, pod and room details, pricing and policies with our help.' },
  { title: 'Go live', text: 'Get listed on Naploo and start receiving bookings.' },
  { title: 'Grow together', text: 'Keep your listing current with support from the partner team.' },
];

const faqs = [
  { q: 'What types of properties can list on Naploo?', a: 'Properties that have sleep pods, either pods only or pods plus private rooms.' },
  { q: 'Can I list if I have both pods and private rooms?', a: 'Yes. Pods are listed first, followed by your private rooms.' },
  { q: 'Can a normal room-only hotel list on Naploo?', a: 'Not yet. We currently onboard only properties that have at least one pod. Room-only listings may come in a later phase.' },
  { q: 'What are the requirements for pod properties?', a: 'You need at least one sleep pod, a verifiable address and basic contact details. Our team will confirm the rest during verification.' },
  { q: 'How long does onboarding take?', a: 'Our partnerships team reviews every application and reaches out within 48 hours to discuss next steps.' },
  { q: 'What fees or commission does Naploo charge?', a: 'It depends on the partnership model. If you own and run your pods, the platform fee is 15% on bookings from Naploo and 10% on your own bookings for 5 years. See the partnership models page for every model with worked examples. The fee for your property is written in your agreement.' },
  { q: 'How can I get support during the listing process?', a: 'Use the contact page or reply to the email from our partner team and we will help you through each step.' },
];

export default function PartnerPage() {
  const initialForm = {
    // Contact
    fullName: '',
    email: '',
    phone: '',
    whatsapp: '',
    // Property
    propertyName: '',
    propertyType: '',
    ownershipStatus: '',
    yearEstablished: '',
    totalRooms: '',
    starRating: '',
    // Location
    addressLine1: '',
    addressLine2: '',
    city: '',
    state: '',
    pincode: '',
    landmark: '',
    googleMapsUrl: '',
    // Space
    availableSpaceSqft: '',
    spaceLocation: '',
    estimatedPods: '',
    powerBackup: '',
    hasWifi: false,
    hasAc: false,
    hasWashroom: false,
    hasParking: false,
    has24x7Access: false,
    hasSecurity: false,
    // Footfall
    monthlyFootfall: '',
    primaryGuestType: '',
    peakSeason: '',
    nearbyTransit: '',
    // Commercial
    preferredModel: '',
    expectedRevenueShare: '',
    gstNumber: '',
    panNumber: '',
    // Misc
    message: '',
    howDidYouHear: '',
    consent: false,
  };

  const [formData, setFormData] = useState(initialForm);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<
    { ok: true; applicationNumber: string } | { ok: false; error: string } | null
  >(null);

  const update = <K extends keyof typeof initialForm>(key: K, value: (typeof initialForm)[K]) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setResult(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/partner-applications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });
      const data = await res.json();
      if (res.ok && data?.ok) {
        setResult({ ok: true, applicationNumber: data.applicationNumber });
        setFormData(initialForm);
        if (typeof window !== 'undefined') {
          window.scrollTo({ top: document.getElementById('partner-form')?.offsetTop ?? 0, behavior: 'smooth' });
        }
      } else {
        setResult({ ok: false, error: data?.error || 'Submission failed. Please try again.' });
      }
    } catch {
      setResult({ ok: false, error: 'Network error. Please check your connection and retry.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <PageHero
        title="List your property on Naploo"
        subtitle="Join Naploo and reach travellers looking for smart, comfortable and affordable sleep pod stays."
        image="/pods/home/pod-corridor.jpg"
      >
        <div className={s.heroBtns}>
          <a className={ui.btn} href="#partner-form">List your property <ArrowRight size={18} aria-hidden="true" /></a>
          <Link className={ui.btnOutline} href="/contact"><Headset size={18} aria-hidden="true" /> Talk to the partner team</Link>
          <Link className={ui.btnOutline} href="/partner/models">See partnership models</Link>
        </div>
      </PageHero>

      <div className={ui.wrap}>
        <section aria-labelledby="why">
          <h2 id="why" className={ui.h2}>Why partner with Naploo?</h2>
          <p className={ui.lead}>Grow your occupancy and brand on a platform built for sleep pods and pod hotels.</p>
          <div className={`${ui.grid} ${ui.grid3}`}>
            {reasons.map((r) => (
              <div className={ui.tile} key={r.title}>
                <r.icon size={26} aria-hidden="true" />
                <h3>{r.title}</h3>
                <p>{r.text}</p>
              </div>
            ))}
          </div>
        </section>

        <section aria-labelledby="pods-only">
          <div className={s.pod}>
            <div className={s.podIcon}><LayoutGrid size={38} aria-hidden="true" /></div>
            <div>
              <h2 id="pods-only">We onboard pod properties only</h2>
              <p>Naploo currently lists and onboards only properties that have sleep pods, or sleep pods plus private rooms. We do not onboard normal room-only hotels yet.</p>
            </div>
            <ul className={s.rules}>
              <li><Check className={s.ok} size={20} aria-hidden="true" /><span><strong>Accepted:</strong> pods only (pod-only properties)</span></li>
              <li><Check className={s.ok} size={20} aria-hidden="true" /><span><strong>Accepted:</strong> pods plus private rooms (hybrid properties)</span></li>
              <li><X className={s.no} size={20} aria-hidden="true" /><span><strong>Not accepted:</strong> normal room-only hotels without any pods</span></li>
            </ul>
          </div>
        </section>

        <section aria-labelledby="types">
          <h2 id="types" className={ui.h2}>Property types we accept</h2>
          <p className={ui.lead}>List any of the following property types on Naploo.</p>
          <div className={s.types}>
            {accepted.map((t) => (
              <article className={s.type} key={t.title}>
                <div className={s.typeImg}>
                  <Image src={t.image} alt="" fill sizes="(max-width: 900px) 100vw, 400px" className={t.ok ? '' : s.typeImgOff} style={{ objectFit: 'cover' }} />
                  <span className={`${s.badge} ${t.ok ? s.badgeOk : s.badgeNo}`}>
                    {t.ok ? <Check size={18} aria-label="Accepted" /> : <X size={18} aria-label="Not accepted" />}
                  </span>
                </div>
                <div className={s.typeBody}>
                  <h3>{t.title}</h3>
                  <p>{t.text}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section aria-labelledby="compare">
          <h2 id="compare" className={ui.h2}>Compare property models on Naploo</h2>
          <p className={ui.lead}>Both models are welcome. Pick the one that matches your property.</p>
          <div className={s.tableWrap}>
            <table className={s.table}>
              <thead>
                <tr><th scope="col">Feature</th><th scope="col">Only pods</th><th scope="col">Pods + private rooms</th></tr>
              </thead>
              <tbody>
                {compare.map((row) => (
                  <tr key={row[0]}>
                    <td>{row[0]}</td>
                    <td>{row[1]}</td>
                    <td>{row[2]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section aria-labelledby="steps">
          <h2 id="steps" className={ui.h2}>How to get listed on Naploo</h2>
          <p className={ui.lead}>A quick, guided onboarding from application to going live.</p>
          <ol className={s.steps}>
            {steps.map((st) => (
              <li key={st.title}>
                <h3>{st.title}</h3>
                <p>{st.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="faq">
          <h2 id="faq" className={ui.h2}>Frequently asked questions</h2>
          <p className={ui.lead}><Globe2 size={15} aria-hidden="true" style={{ verticalAlign: '-2px' }} /> Everything you need to know before you apply.</p>
          <div className={s.faq}>
            {faqs.map((f) => (
              <details key={f.q}>
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        <section id="partner-form" className={s.formWrap} aria-labelledby="form-title">
          <h2 id="form-title" className={ui.h2}>List your property on Naploo</h2>
          <p className={ui.lead}>Tell us about your property. Properties must have at least one pod. Our partner team will get in touch within 48 hours.</p>
      <div className="bg-white border border-[#e7e1d4] rounded-[14px] p-5 sm:p-8">
        {result?.ok ? (
          <div className="text-center py-8">
            <div className="w-16 h-16 mx-auto mb-4 bg-[#e9f1ea] border border-[#c9dccb] rounded-full flex items-center justify-center">
              <CheckCircle className="w-8 h-8 text-[#004d3b]" />
            </div>
            <h3 className="font-serif text-2xl font-bold text-[#17301f] mb-2">Application received</h3>
            <p className="text-slate-500 mb-4">
              Thank you. Your application has been submitted successfully.
            </p>
            <div className="inline-flex items-center gap-2 bg-[#e9f1ea] border border-[#c9dccb] rounded-xl px-4 py-2 mb-6">
              <span className="text-sm text-slate-600">Reference</span>
              <span className="font-mono font-semibold text-[#004d3b] text-sm">{result.applicationNumber}</span>
            </div>
            <p className="text-sm text-slate-500 mb-6">
              Our partnerships team will review your details and reach out within <strong>48 hours</strong>.
            </p>
            <button
              type="button"
              onClick={() => setResult(null)}
              className="inline-flex items-center justify-center gap-2 bg-white border border-[#e7e1d4] text-slate-700 px-6 py-2.5 rounded-xl text-sm font-semibold hover:bg-[#faf8f5] transition"
            >
              Submit another property
            </button>
          </div>
        ) : (
        <form onSubmit={handleSubmit} className="space-y-8">
          {result && !result.ok && (
            <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-3 text-sm">
              {result.error}
            </div>
          )}

          {/* Section 1: Contact */}
          <div>
            <div className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 rounded-lg bg-[#e9f1ea] text-[#004d3b] text-sm font-bold flex items-center justify-center">1</div>
              <h3 className="font-serif text-lg font-bold text-[#17301f]">Owner / Contact</h3>
            </div>
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="pf-1" className="block text-slate-700 text-sm mb-1.5">Full Name <span className="text-red-500">*</span></label>
                <input id="pf-1"
                  type="text" required value={formData.fullName}
                  onChange={(e) => update('fullName', e.target.value)}
                  className="w-full bg-white border border-[#e7e1d4] rounded-lg px-3 py-3 text-base text-[#17301f] placeholder:text-slate-400 focus:outline-none focus:border-[#004d3b] focus:ring-2 focus:ring-[#004d3b]/25 transition"
                  placeholder="Rajesh Kumar"
                />
              </div>
              <div>
                <label htmlFor="pf-2" className="block text-slate-700 text-sm mb-1.5">Phone <span className="text-red-500">*</span></label>
                <input id="pf-2"
                  type="tel" required value={formData.phone}
                  onChange={(e) => update('phone', e.target.value)}
                  className="w-full bg-white border border-[#e7e1d4] rounded-lg px-3 py-3 text-base text-[#17301f] placeholder:text-slate-400 focus:outline-none focus:border-[#004d3b] focus:ring-2 focus:ring-[#004d3b]/25 transition"
                  placeholder="+91 98765 43210"
                />
              </div>
              <div>
                <label htmlFor="pf-3" className="block text-slate-700 text-sm mb-1.5">Email <span className="text-red-500">*</span></label>
                <input id="pf-3"
                  type="email" required value={formData.email}
                  onChange={(e) => update('email', e.target.value)}
                  className="w-full bg-white border border-[#e7e1d4] rounded-lg px-3 py-3 text-base text-[#17301f] placeholder:text-slate-400 focus:outline-none focus:border-[#004d3b] focus:ring-2 focus:ring-[#004d3b]/25 transition"
                  placeholder="owner@example.com"
                />
              </div>
              <div>
                <label htmlFor="pf-4" className="block text-slate-700 text-sm mb-1.5">WhatsApp (optional)</label>
                <input id="pf-4"
                  type="tel" value={formData.whatsapp}
                  onChange={(e) => update('whatsapp', e.target.value)}
                  className="w-full bg-white border border-[#e7e1d4] rounded-lg px-3 py-3 text-base text-[#17301f] placeholder:text-slate-400 focus:outline-none focus:border-[#004d3b] focus:ring-2 focus:ring-[#004d3b]/25 transition"
                  placeholder="Same as phone if blank"
                />
              </div>
            </div>
          </div>

          {/* Section 2: Property */}
          <div>
            <div className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 rounded-lg bg-[#e9f1ea] text-[#004d3b] text-sm font-bold flex items-center justify-center">2</div>
              <h3 className="font-serif text-lg font-bold text-[#17301f]">Property Information</h3>
            </div>
            <div className="grid md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <label htmlFor="pf-5" className="block text-slate-700 text-sm mb-1.5">Property / Business Name <span className="text-red-500">*</span></label>
                <input id="pf-5"
                  type="text" required value={formData.propertyName}
                  onChange={(e) => update('propertyName', e.target.value)}
                  className="w-full bg-white border border-[#e7e1d4] rounded-lg px-3 py-3 text-base text-[#17301f] placeholder:text-slate-400 focus:outline-none focus:border-[#004d3b] focus:ring-2 focus:ring-[#004d3b]/25 transition"
                  placeholder="Hotel Sunrise / Sharma Homestay"
                />
              </div>
              <div>
                <label htmlFor="pf-6" className="block text-slate-700 text-sm mb-1.5">Property Type <span className="text-red-500">*</span></label>
                <select id="pf-6" required value={formData.propertyType}
                  onChange={(e) => update('propertyType', e.target.value)}
                  className="w-full bg-white border border-[#e7e1d4] rounded-lg px-3 py-3 text-base text-[#17301f] focus:outline-none focus:border-[#004d3b] focus:ring-2 focus:ring-[#004d3b]/25 transition">
                  <option value="">Select Type</option>
                  <option value="hotel">Hotel</option>
                  <option value="homestay">Homestay</option>
                  <option value="hostel">Hostel / Backpackers</option>
                  <option value="resort">Resort</option>
                  <option value="guesthouse">Guest House</option>
                  <option value="mall">Mall / Shopping Center</option>
                  <option value="airport">Airport</option>
                  <option value="railway">Railway Station</option>
                  <option value="bus-terminal">Bus Terminal</option>
                  <option value="coworking">Co-working Space</option>
                  <option value="hospital">Hospital</option>
                  <option value="commercial">Commercial Building</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div>
                <label htmlFor="pf-7" className="block text-slate-700 text-sm mb-1.5">Ownership Status <span className="text-red-500">*</span></label>
                <select id="pf-7" required value={formData.ownershipStatus}
                  onChange={(e) => update('ownershipStatus', e.target.value)}
                  className="w-full bg-white border border-[#e7e1d4] rounded-lg px-3 py-3 text-base text-[#17301f] focus:outline-none focus:border-[#004d3b] focus:ring-2 focus:ring-[#004d3b]/25 transition">
                  <option value="">Select</option>
                  <option value="owner">Owner</option>
                  <option value="long-lease">Long-term Lease</option>
                  <option value="manager">Manager / Operator</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div>
                <label htmlFor="pf-8" className="block text-slate-700 text-sm mb-1.5">Year Established</label>
                <input id="pf-8"
                  type="text" value={formData.yearEstablished}
                  onChange={(e) => update('yearEstablished', e.target.value)}
                  className="w-full bg-white border border-[#e7e1d4] rounded-lg px-3 py-3 text-base text-[#17301f] placeholder:text-slate-400 focus:outline-none focus:border-[#004d3b] focus:ring-2 focus:ring-[#004d3b]/25 transition"
                  placeholder="2018"
                />
              </div>
              <div>
                <label htmlFor="pf-9" className="block text-slate-700 text-sm mb-1.5">Total Existing Rooms / Units</label>
                <input id="pf-9"
                  type="text" value={formData.totalRooms}
                  onChange={(e) => update('totalRooms', e.target.value)}
                  className="w-full bg-white border border-[#e7e1d4] rounded-lg px-3 py-3 text-base text-[#17301f] placeholder:text-slate-400 focus:outline-none focus:border-[#004d3b] focus:ring-2 focus:ring-[#004d3b]/25 transition"
                  placeholder="e.g., 24"
                />
              </div>
              <div>
                <label htmlFor="pf-10" className="block text-slate-700 text-sm mb-1.5">Star Rating (if any)</label>
                <select id="pf-10" value={formData.starRating}
                  onChange={(e) => update('starRating', e.target.value)}
                  className="w-full bg-white border border-[#e7e1d4] rounded-lg px-3 py-3 text-base text-[#17301f] focus:outline-none focus:border-[#004d3b] focus:ring-2 focus:ring-[#004d3b]/25 transition">
                  <option value="">Not applicable</option>
                  <option value="budget">Budget / Unrated</option>
                  <option value="2">2 Star</option>
                  <option value="3">3 Star</option>
                  <option value="4">4 Star</option>
                  <option value="5">5 Star</option>
                </select>
              </div>
            </div>
          </div>

          {/* Section 3: Location */}
          <div>
            <div className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 rounded-lg bg-[#e9f1ea] text-[#004d3b] text-sm font-bold flex items-center justify-center">3</div>
              <h3 className="font-serif text-lg font-bold text-[#17301f]">Location</h3>
            </div>
            <div className="grid md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <label htmlFor="pf-11" className="block text-slate-700 text-sm mb-1.5">Address Line 1 <span className="text-red-500">*</span></label>
                <input id="pf-11"
                  type="text" required value={formData.addressLine1}
                  onChange={(e) => update('addressLine1', e.target.value)}
                  className="w-full bg-white border border-[#e7e1d4] rounded-lg px-3 py-3 text-base text-[#17301f] placeholder:text-slate-400 focus:outline-none focus:border-[#004d3b] focus:ring-2 focus:ring-[#004d3b]/25 transition"
                  placeholder="Building / Plot, Street"
                />
              </div>
              <div className="md:col-span-2">
                <label htmlFor="pf-12" className="block text-slate-700 text-sm mb-1.5">Address Line 2</label>
                <input id="pf-12"
                  type="text" value={formData.addressLine2}
                  onChange={(e) => update('addressLine2', e.target.value)}
                  className="w-full bg-white border border-[#e7e1d4] rounded-lg px-3 py-3 text-base text-[#17301f] placeholder:text-slate-400 focus:outline-none focus:border-[#004d3b] focus:ring-2 focus:ring-[#004d3b]/25 transition"
                  placeholder="Area / Sector"
                />
              </div>
              <div>
                <label htmlFor="pf-13" className="block text-slate-700 text-sm mb-1.5">City <span className="text-red-500">*</span></label>
                <input id="pf-13"
                  type="text" required value={formData.city}
                  onChange={(e) => update('city', e.target.value)}
                  className="w-full bg-white border border-[#e7e1d4] rounded-lg px-3 py-3 text-base text-[#17301f] placeholder:text-slate-400 focus:outline-none focus:border-[#004d3b] focus:ring-2 focus:ring-[#004d3b]/25 transition"
                  placeholder="Mumbai"
                />
              </div>
              <div>
                <label htmlFor="pf-14" className="block text-slate-700 text-sm mb-1.5">State <span className="text-red-500">*</span></label>
                <input id="pf-14"
                  type="text" required value={formData.state}
                  onChange={(e) => update('state', e.target.value)}
                  className="w-full bg-white border border-[#e7e1d4] rounded-lg px-3 py-3 text-base text-[#17301f] placeholder:text-slate-400 focus:outline-none focus:border-[#004d3b] focus:ring-2 focus:ring-[#004d3b]/25 transition"
                  placeholder="Maharashtra"
                />
              </div>
              <div>
                <label htmlFor="pf-15" className="block text-slate-700 text-sm mb-1.5">Pincode <span className="text-red-500">*</span></label>
                <input id="pf-15"
                  type="text" required value={formData.pincode}
                  onChange={(e) => update('pincode', e.target.value)}
                  className="w-full bg-white border border-[#e7e1d4] rounded-lg px-3 py-3 text-base text-[#17301f] placeholder:text-slate-400 focus:outline-none focus:border-[#004d3b] focus:ring-2 focus:ring-[#004d3b]/25 transition"
                  placeholder="400001"
                />
              </div>
              <div>
                <label htmlFor="pf-16" className="block text-slate-700 text-sm mb-1.5">Nearest Landmark</label>
                <input id="pf-16"
                  type="text" value={formData.landmark}
                  onChange={(e) => update('landmark', e.target.value)}
                  className="w-full bg-white border border-[#e7e1d4] rounded-lg px-3 py-3 text-base text-[#17301f] placeholder:text-slate-400 focus:outline-none focus:border-[#004d3b] focus:ring-2 focus:ring-[#004d3b]/25 transition"
                  placeholder="Near Airport Metro"
                />
              </div>
              <div className="md:col-span-2">
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-slate-600 text-xs">Google Maps URL (optional)</label>
                  <a
                    href="https://www.google.com/maps"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-[#004d3b] hover:underline"
                    title="Open Google Maps, find your property, tap Share → Copy link, paste it here"
                  >
                    Pin on Maps →
                  </a>
                </div>
                <input
                  type="url" value={formData.googleMapsUrl}
                  onChange={(e) => update('googleMapsUrl', e.target.value)}
                  className="w-full bg-white border border-[#e7e1d4] rounded-lg px-3 py-3 text-base text-[#17301f] placeholder:text-slate-400 focus:outline-none focus:border-[#004d3b] focus:ring-2 focus:ring-[#004d3b]/25 transition"
                  placeholder="https://maps.app.goo.gl/... or https://maps.google.com/?q=..."
                />
                <p className="text-sm text-slate-500 mt-1">
                  Open Google Maps → search your property → tap <strong>Share</strong> → <strong>Copy link</strong> → paste here. Helps our team verify location instantly.
                </p>
              </div>
            </div>
          </div>

          {/* Section 4: Space & Amenities */}
          <div>
            <div className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 rounded-lg bg-[#e9f1ea] text-[#004d3b] text-sm font-bold flex items-center justify-center">4</div>
              <h3 className="font-serif text-lg font-bold text-[#17301f]">Space &amp; Amenities</h3>
            </div>
            <div className="grid md:grid-cols-2 gap-4 mb-4">
              <div>
                <label htmlFor="pf-17" className="block text-slate-700 text-sm mb-1.5">Available Space (sq ft) <span className="text-red-500">*</span></label>
                <input id="pf-17"
                  type="text" required value={formData.availableSpaceSqft}
                  onChange={(e) => update('availableSpaceSqft', e.target.value)}
                  className="w-full bg-white border border-[#e7e1d4] rounded-lg px-3 py-3 text-base text-[#17301f] placeholder:text-slate-400 focus:outline-none focus:border-[#004d3b] focus:ring-2 focus:ring-[#004d3b]/25 transition"
                  placeholder="e.g., 500"
                />
              </div>
              <div>
                <label htmlFor="pf-18" className="block text-slate-700 text-sm mb-1.5">Space Location <span className="text-red-500">*</span></label>
                <select id="pf-18" required value={formData.spaceLocation}
                  onChange={(e) => update('spaceLocation', e.target.value)}
                  className="w-full bg-white border border-[#e7e1d4] rounded-lg px-3 py-3 text-base text-[#17301f] focus:outline-none focus:border-[#004d3b] focus:ring-2 focus:ring-[#004d3b]/25 transition">
                  <option value="">Select</option>
                  <option value="lobby">Lobby</option>
                  <option value="rooftop">Rooftop</option>
                  <option value="basement">Basement</option>
                  <option value="floor">Dedicated Floor</option>
                  <option value="annexe">Annexe / Separate Block</option>
                  <option value="garage">Garage / Parking</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div>
                <label htmlFor="pf-19" className="block text-slate-700 text-sm mb-1.5">Pods You Will Host <span className="text-red-500">*</span></label>
                <input id="pf-19"
                  type="text" required value={formData.estimatedPods}
                  onChange={(e) => update('estimatedPods', e.target.value)}
                  className="w-full bg-white border border-[#e7e1d4] rounded-lg px-3 py-3 text-base text-[#17301f] placeholder:text-slate-400 focus:outline-none focus:border-[#004d3b] focus:ring-2 focus:ring-[#004d3b]/25 transition"
                  placeholder="e.g., 6 pods"
                />
                <p className="mt-1.5 text-sm text-slate-600">
                  Naploo lists properties that run pods, or pods plus rooms. Properties with only rooms are not onboarded yet.
                </p>
              </div>
              <div>
                <label htmlFor="pf-20" className="block text-slate-700 text-sm mb-1.5">Power Backup</label>
                <select id="pf-20" value={formData.powerBackup}
                  onChange={(e) => update('powerBackup', e.target.value)}
                  className="w-full bg-white border border-[#e7e1d4] rounded-lg px-3 py-3 text-base text-[#17301f] focus:outline-none focus:border-[#004d3b] focus:ring-2 focus:ring-[#004d3b]/25 transition">
                  <option value="">Select</option>
                  <option value="none">None</option>
                  <option value="inverter">Inverter</option>
                  <option value="generator">Generator (Full)</option>
                  <option value="partial">Partial Backup</option>
                </select>
              </div>
            </div>
            <p className="text-sm text-slate-600 mb-2">Tick all amenities available at the proposed space:</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {[
                ['hasWifi', 'High-speed Wi-Fi'],
                ['hasAc', 'Air Conditioning'],
                ['hasWashroom', 'Washroom Access'],
                ['hasParking', 'Parking'],
                ['has24x7Access', '24×7 Access'],
                ['hasSecurity', 'Security / CCTV'],
              ].map(([key, label]) => (
                <label key={key} className="flex items-center gap-2 bg-[#faf8f5] border border-[#e7e1d4] rounded-lg px-3 py-2 cursor-pointer hover:border-[#004d3b] transition">
                  <input
                    type="checkbox"
                    checked={Boolean(formData[key as keyof typeof formData])}
                    onChange={(e) => update(key as keyof typeof initialForm, e.target.checked as never)}
                    className="accent-[#004d3b] w-4 h-4"
                  />
                  <span className="text-sm text-slate-700">{label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Section 5: Footfall & Operations */}
          <div>
            <div className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 rounded-lg bg-[#e9f1ea] text-[#004d3b] text-sm font-bold flex items-center justify-center">5</div>
              <h3 className="font-serif text-lg font-bold text-[#17301f]">Footfall &amp; Operations</h3>
            </div>
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="pf-21" className="block text-slate-700 text-sm mb-1.5">Approx Monthly Footfall</label>
                <select id="pf-21" value={formData.monthlyFootfall}
                  onChange={(e) => update('monthlyFootfall', e.target.value)}
                  className="w-full bg-white border border-[#e7e1d4] rounded-lg px-3 py-3 text-base text-[#17301f] focus:outline-none focus:border-[#004d3b] focus:ring-2 focus:ring-[#004d3b]/25 transition">
                  <option value="">Select range</option>
                  <option value="<500">Less than 500</option>
                  <option value="500-2000">500 – 2,000</option>
                  <option value="2000-5000">2,000 – 5,000</option>
                  <option value="5000-15000">5,000 – 15,000</option>
                  <option value="15000+">15,000+</option>
                </select>
              </div>
              <div>
                <label htmlFor="pf-22" className="block text-slate-700 text-sm mb-1.5">Primary Guest Type</label>
                <select id="pf-22" value={formData.primaryGuestType}
                  onChange={(e) => update('primaryGuestType', e.target.value)}
                  className="w-full bg-white border border-[#e7e1d4] rounded-lg px-3 py-3 text-base text-[#17301f] focus:outline-none focus:border-[#004d3b] focus:ring-2 focus:ring-[#004d3b]/25 transition">
                  <option value="">Select</option>
                  <option value="business">Business Travellers</option>
                  <option value="leisure">Leisure / Tourists</option>
                  <option value="transit">Transit / Layover</option>
                  <option value="medical">Medical Travellers</option>
                  <option value="students">Students / Backpackers</option>
                  <option value="mixed">Mixed</option>
                </select>
              </div>
              <div>
                <label htmlFor="pf-23" className="block text-slate-700 text-sm mb-1.5">Peak Season</label>
                <input id="pf-23"
                  type="text" value={formData.peakSeason}
                  onChange={(e) => update('peakSeason', e.target.value)}
                  className="w-full bg-white border border-[#e7e1d4] rounded-lg px-3 py-3 text-base text-[#17301f] placeholder:text-slate-400 focus:outline-none focus:border-[#004d3b] focus:ring-2 focus:ring-[#004d3b]/25 transition"
                  placeholder="e.g., Oct–Feb"
                />
              </div>
              <div>
                <label htmlFor="pf-24" className="block text-slate-700 text-sm mb-1.5">Nearby Transit Hubs</label>
                <input id="pf-24"
                  type="text" value={formData.nearbyTransit}
                  onChange={(e) => update('nearbyTransit', e.target.value)}
                  className="w-full bg-white border border-[#e7e1d4] rounded-lg px-3 py-3 text-base text-[#17301f] placeholder:text-slate-400 focus:outline-none focus:border-[#004d3b] focus:ring-2 focus:ring-[#004d3b]/25 transition"
                  placeholder="Airport 2km, Metro 500m"
                />
              </div>
            </div>
          </div>

          {/* Section 6: Commercial */}
          <div>
            <div className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 rounded-lg bg-[#e9f1ea] text-[#004d3b] text-sm font-bold flex items-center justify-center">6</div>
              <h3 className="font-serif text-lg font-bold text-[#17301f]">Commercial Preferences</h3>
            </div>
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="pf-25" className="block text-slate-700 text-sm mb-1.5">Preferred Model</label>
                <select id="pf-25" value={formData.preferredModel}
                  onChange={(e) => update('preferredModel', e.target.value)}
                  className="w-full bg-white border border-[#e7e1d4] rounded-lg px-3 py-3 text-base text-[#17301f] focus:outline-none focus:border-[#004d3b] focus:ring-2 focus:ring-[#004d3b]/25 transition">
                  <option value="">Select</option>
                  <option value="naploo-deploys">Naploo deploys pods (revenue share)</option>
                  <option value="self-buy">I buy pods, Naploo manages (lease)</option>
                  <option value="self-operate">I buy &amp; operate myself (100% revenue)</option>
                  <option value="unsure">Not sure — recommend best fit</option>
                </select>
              </div>
              <div>
                <label htmlFor="pf-26" className="block text-slate-700 text-sm mb-1.5">Expected Revenue Share (%)</label>
                <input id="pf-26"
                  type="text" value={formData.expectedRevenueShare}
                  onChange={(e) => update('expectedRevenueShare', e.target.value)}
                  className="w-full bg-white border border-[#e7e1d4] rounded-lg px-3 py-3 text-base text-[#17301f] placeholder:text-slate-400 focus:outline-none focus:border-[#004d3b] focus:ring-2 focus:ring-[#004d3b]/25 transition"
                  placeholder="e.g., 30%"
                />
              </div>
              <div>
                <label htmlFor="pf-27" className="block text-slate-700 text-sm mb-1.5">GST Number (optional)</label>
                <input id="pf-27"
                  type="text" value={formData.gstNumber}
                  onChange={(e) => update('gstNumber', e.target.value)}
                  className="w-full bg-white border border-[#e7e1d4] rounded-lg px-3 py-3 text-base text-[#17301f] placeholder:text-slate-400 focus:outline-none focus:border-[#004d3b] focus:ring-2 focus:ring-[#004d3b]/25 transition"
                  placeholder="22AAAAA0000A1Z5"
                />
              </div>
              <div>
                <label htmlFor="pf-28" className="block text-slate-700 text-sm mb-1.5">PAN (optional)</label>
                <input id="pf-28"
                  type="text" value={formData.panNumber}
                  onChange={(e) => update('panNumber', e.target.value)}
                  className="w-full bg-white border border-[#e7e1d4] rounded-lg px-3 py-3 text-base text-[#17301f] placeholder:text-slate-400 focus:outline-none focus:border-[#004d3b] focus:ring-2 focus:ring-[#004d3b]/25 transition"
                  placeholder="ABCDE1234F"
                />
              </div>
            </div>
          </div>

          {/* Section 7: Misc */}
          <div>
            <div className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 rounded-lg bg-[#e9f1ea] text-[#004d3b] text-sm font-bold flex items-center justify-center">7</div>
              <h3 className="font-serif text-lg font-bold text-[#17301f]">Additional Details</h3>
            </div>
            <div className="space-y-4">
              <div>
                <label htmlFor="pf-29" className="block text-slate-700 text-sm mb-1.5">Anything else about your property / vision</label>
                <textarea id="pf-29"
                  rows={4} value={formData.message}
                  onChange={(e) => update('message', e.target.value)}
                  className="w-full bg-white border border-[#e7e1d4] rounded-lg px-3 py-3 text-base text-[#17301f] placeholder:text-slate-400 focus:outline-none focus:border-[#004d3b] focus:ring-2 focus:ring-[#004d3b]/25 transition resize-none"
                  placeholder="Tell us about your property, goals, timelines, etc."
                />
              </div>
              <div>
                <label htmlFor="pf-30" className="block text-slate-700 text-sm mb-1.5">How did you hear about Naploo?</label>
                <select id="pf-30" value={formData.howDidYouHear}
                  onChange={(e) => update('howDidYouHear', e.target.value)}
                  className="w-full bg-white border border-[#e7e1d4] rounded-lg px-3 py-3 text-base text-[#17301f] focus:outline-none focus:border-[#004d3b] focus:ring-2 focus:ring-[#004d3b]/25 transition">
                  <option value="">Select</option>
                  <option value="google">Google Search</option>
                  <option value="instagram">Instagram</option>
                  <option value="facebook">Facebook</option>
                  <option value="referral">Referral</option>
                  <option value="news">News / Media</option>
                  <option value="event">Event / Conference</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <label className="flex items-start gap-2 bg-[#faf8f5] border border-[#e7e1d4] rounded-lg px-3 py-2.5 cursor-pointer">
                <input
                  type="checkbox" required checked={formData.consent}
                  onChange={(e) => update('consent', e.target.checked)}
                  className="accent-[#004d3b] w-4 h-4 mt-0.5"
                />
                <span className="text-sm text-slate-700">
                  I authorise Naploo to contact me regarding this application and agree to the <Link href="/terms" className="text-[#004d3b] underline">Terms of Service</Link> and <Link href="/privacy" className="text-[#004d3b] underline">Privacy Policy</Link>.
                </span>
              </label>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-[#004d3b] text-white py-4 rounded-[10px] font-bold hover:bg-[#003f33] transition flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {submitting ? 'Submitting…' : 'Submit Property Details'}
            {!submitting && <ArrowRight className="w-5 h-5" />}
          </button>

          <p className="text-slate-500 text-sm text-center">
            Our partnerships team typically responds within 48 hours.
          </p>
        </form>
        )}
      </div>
        </section>
      </div>

      <PortalCta title="Ready to partner with Naploo?" text="List your pod property today and reach travellers looking for pod stays." href="#partner-form" label="List your property" />
    </div>
  );
}
