import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Download Naploo App | Book Sleep Pods on the Go",
  description: "Download the Naploo app for iOS and Android. Book premium sleep pods, manage bookings, and find pods near you — all from your phone.",
  keywords: "naploo app download, sleep pod app, naploo android, naploo ios, pod booking app",
  openGraph: {
    title: "Download the Naploo App",
    description: "Book premium sleep pods on the go. Available for iOS and Android.",
    url: "https://naploo.com/download",
  },
  alternates: { canonical: "https://naploo.com/download" },
};

import React from 'react';
import { BarChart3, BedDouble, Bell, Download, MapPin, Star, Wallet, Zap, Gift, TrendingUp } from 'lucide-react';
import { PageHero, PortalCta } from '@/components/portal/PortalChrome';
import ui from '@/components/portal/Portal.module.css';
import s from './download.module.css';

// the newest customer build; the file sits on the server beside the older one and is not kept in git (it is large)
const customerApkPath = '/downloads/naploo-app.apk';
const partnerApkPath = '/downloads/naploo-partner-app.apk';

const features = [
  { icon: MapPin, title: 'Find pods nearby', desc: 'Discover sleep pods at airports, railways, malls, and hotels across India.' },
  { icon: Zap, title: 'Instant booking', desc: 'Book a pod in seconds. Check-in with a QR code, no waiting.' },
  { icon: Wallet, title: 'Pay by the hour', desc: 'Only pay for the time you rest.' },
  { icon: Bell, title: 'Smart reminders', desc: 'Get alerts for check-in, check-out, and exclusive deals.' },
  { icon: Star, title: 'Rate and review', desc: 'Share your experience and help fellow travellers find the best pods.' },
  { icon: Gift, title: 'Rewards and offers', desc: 'Earn points on every booking and unlock exclusive discounts.' },
];

const partnerFeatures = [
  { icon: BarChart3, title: 'Real-time dashboard', desc: 'Track bookings, revenue, and occupancy from anywhere.' },
  { icon: BedDouble, title: 'Pod management', desc: 'Manage inventory, set pricing, and control availability.' },
  { icon: Wallet, title: 'Earnings and payouts', desc: 'Monitor earnings and request payouts.' },
  { icon: TrendingUp, title: 'Analytics', desc: 'Insights on guest patterns and revenue trends.' },
];

export default function DownloadPage() {
  return (
    <>
      <PageHero
        title="Download the Naploo app"
        subtitle="Book sleep pods, manage your stays and discover pods near you from your phone."
      >
        <div className={s.dl}>
          <a href={customerApkPath} className={ui.btn}>
            <Download size={18} /> Customer app (APK)
          </a>
          <a href={partnerApkPath} className={ui.btnOutline}>
            <Download size={18} /> Partner app (APK)
          </a>
        </div>
        <p className={s.note}>Android APK, install directly on your device. Updated 14 Dec 2026. Older partner app installed? Uninstall it first, then install this one.</p>
      </PageHero>
      <div className={ui.wrap}>
        <section>
          <h2 className={ui.h2}>Also coming to the stores</h2>
          <p className={ui.lead}>We are working on store listings for iOS and Android.</p>
          <div className={s.soon}>
            <span>App Store, coming soon</span>
            <span>Google Play, coming soon</span>
          </div>
        </section>

        <section>
          <h2 className={ui.h2}>Naploo for travellers</h2>
          <p className={ui.lead}>Everything you need to find, book, and enjoy sleep pods across India.</p>
          <div className={`${ui.grid} ${ui.grid3}`}>
            {features.map((f) => (
              <div key={f.title} className={ui.tile}>
                <f.icon size={22} />
                <h3>{f.title}</h3>
                <p>{f.desc}</p>
              </div>
            ))}
          </div>
        </section>

        <section className={ui.panel}>
          <h2 className={ui.h2}>Naploo partner app</h2>
          <p className={ui.lead}>
            For property owners: manage your pods, track bookings, and grow your business.
          </p>
          <div className={`${ui.grid} ${ui.grid4}`}>
            {partnerFeatures.map((f) => (
              <div key={f.title} className={ui.tile}>
                <f.icon size={22} />
                <h3>{f.title}</h3>
                <p>{f.desc}</p>
              </div>
            ))}
          </div>
          <div className={s.dl}>
            <a href={partnerApkPath} className={ui.btn}>
              <Download size={18} /> Partner app (APK)
            </a>
          </div>
        </section>
      </div>
      <PortalCta
        title="Start resting smarter today"
        text="Find a pod near you or list your property on Naploo."
        href="/search?mode=pods"
        label="Find pods near you"
      />
    </>
  );
}
