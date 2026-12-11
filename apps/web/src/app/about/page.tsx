import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "About Naploo | India's Leading Sleep Pod Company",
  description: "Learn about Naploo's mission to make clean, private hourly rest spaces available at prime locations across India.",
  keywords: "about naploo, sleep pod company India, pod hotel startup, naploo story, rest revolution India",
  openGraph: {
    title: "About Naploo - Revolutionizing Rest in India",
    description: "Learn about our mission to bring premium sleep pods to every corner of India.",
    url: "https://naploo.com/about",
  },
  alternates: { canonical: "https://naploo.com/about" },
};

import React from 'react';
import Link from 'next/link';
import { PageHero, PortalCta } from '@/components/portal/PortalChrome';
import ui from '@/components/portal/Portal.module.css';
import s from './about.module.css';

const values = [
  { title: 'Innovation', desc: 'Constantly pushing boundaries in pod technology and design' },
  { title: 'Comfort', desc: 'Every pod designed for maximum rest and relaxation' },
  { title: 'Accessibility', desc: 'Premium rest experience at affordable prices' },
  { title: 'Sustainability', desc: 'Eco-friendly materials and energy-efficient pods' },
];

const gallery = [
  { src: '/pods/home/pod-corridor.jpg', title: 'Pod corridor', desc: 'Private pods in a quiet, well-kept space' },
  { src: '/pods/home/pod-inside.jpg', title: 'Inside a pod', desc: 'A private rest layout built for comfort' },
  { src: '/images/galaxy-pod.webp', title: 'Galaxy pod', desc: 'Modern design for a restful stay' },
];

export default function AboutPage() {
  return (
    <>
      <PageHero
        title="Redefining rest for modern travellers"
        subtitle="Everyone deserves a comfortable place to rest, anywhere, anytime."
      />
      <div className={ui.wrap}>
        <section className={s.split}>
          <div>
            <h2 className={ui.h2}>Making rest accessible to everyone</h2>
            <p>
              We believe that quality rest should not be a luxury. Our mission is to provide
              affordable, comfortable, and hygienic sleeping pods across India - at airports,
              hotels, train stations, and beyond.
            </p>
          </div>
          <img className={s.photo} src="/images/naploo-lobby.webp" alt="Naploo pod hotel lobby" />
        </section>

        <section>
          <h2 className={ui.h2}>What drives us forward</h2>
          <p className={ui.lead}>The principles behind every pod we list.</p>
          <div className={`${ui.grid} ${ui.grid4}`}>
            {values.map((value, index) => (
              <div key={index} className={ui.tile}>
                <span className={s.num}>{index + 1}</span>
                <h3>{value.title}</h3>
                <p>{value.desc}</p>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2 className={ui.h2}>Experience premium design</h2>
          <p className={ui.lead}>A look at the pod stays you can book on Naploo.</p>
          <div className={`${ui.grid} ${ui.grid3}`}>
            {gallery.map((g) => (
              <div key={g.src} className={s.card}>
                <img src={g.src} alt={g.title} />
                <div>
                  <h3>{g.title}</h3>
                  <p>{g.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className={ui.panel}>
          <p style={{ margin: 0, fontSize: 15, color: '#4a554d' }}>A product by</p>
          <h2 className={ui.h2}>BIDUA Industries</h2>
          <p className={ui.lead}>
            BIDUA Industries is a forward-thinking company focused on creating innovative
            products that improve everyday life. From sleeping pods to smart home solutions,
            we&apos;re building the future, one product at a time.
          </p>
          <div className={s.actions}>
            <a className={ui.btnOutline} href="https://biduapods.com" target="_blank" rel="noopener noreferrer">
              Visit BIDUA Pods
            </a>
            <Link className={ui.btn} href="/partner">Partner with us</Link>
          </div>
        </section>
      </div>
      <PortalCta
        title="Join the Naploo family"
        text="Whether you are a traveller or a pod property owner, there is a place for you."
        href="/partner"
        label="Become a partner"
      />
    </>
  );
}
