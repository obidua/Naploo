import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: "Naploo Locations | Find Sleep Pods Near You",
  description: "Find Naploo sleep pods across India. Locations at Delhi, Mumbai, Bangalore airports, railway stations, malls, and hotels. 50+ locations.",
  keywords: "naploo locations, sleep pods Delhi, pods Mumbai, airport pods India, railway station pods, pod locations",
  openGraph: {
    title: "Naploo Locations | Find Sleep Pods Near You",
    description: "Find Naploo sleep pods across India. Locations at Delhi, Mumbai, Bangalore airports, railway stations, malls, and hotels. 50+ locations.",
    url: "https://naploo.com/locations",
    siteName: "Naploo",
    type: "website",
  },
  alternates: { canonical: "https://naploo.com/locations" },

};

import React from 'react';
import Link from 'next/link';
import {
  ArrowRight, BedDouble, Building2, CalendarDays, Check, ChevronDown, Clock, Clock3, Layers3,
  MapPin, Plane, Search, Star, TrainFront, UserRound,
} from 'lucide-react';
import { PageHero, PortalCta } from '@/components/portal/PortalChrome';
import ui from '@/components/portal/Portal.module.css';
import s from './locations.module.css';

const locations = [
  {
    city: 'New Delhi',
    state: 'Delhi',
    spots: [
      { name: 'IGI Airport T3', type: 'Airport', pods: 24, rating: 4.8, open: '24/7' },
      { name: 'New Delhi Railway Station', type: 'Railway', pods: 16, rating: 4.6, open: '24/7' },
      { name: 'Connaught Place', type: 'City Center', pods: 12, rating: 4.7, open: '6AM-12AM' },
      { name: 'Nehru Place', type: 'Business Hub', pods: 8, rating: 4.5, open: '8AM-10PM' },
    ],
  },
  {
    city: 'Mumbai',
    state: 'Maharashtra',
    spots: [
      { name: 'CSIA Airport T2', type: 'Airport', pods: 32, rating: 4.9, open: '24/7' },
      { name: 'Mumbai Central', type: 'Railway', pods: 20, rating: 4.7, open: '24/7' },
      { name: 'BKC', type: 'Business Hub', pods: 16, rating: 4.8, open: '7AM-11PM' },
      { name: 'Andheri East', type: 'Corporate', pods: 10, rating: 4.6, open: '8AM-10PM' },
    ],
  },
  {
    city: 'Bangalore',
    state: 'Karnataka',
    spots: [
      { name: 'KIA Airport', type: 'Airport', pods: 28, rating: 4.8, open: '24/7' },
      { name: 'Majestic', type: 'Bus Terminal', pods: 14, rating: 4.5, open: '24/7' },
      { name: 'Whitefield', type: 'IT Park', pods: 18, rating: 4.7, open: '6AM-12AM' },
      { name: 'Electronic City', type: 'IT Park', pods: 12, rating: 4.6, open: '7AM-11PM' },
    ],
  },
  {
    city: 'Chennai',
    state: 'Tamil Nadu',
    spots: [
      { name: 'Chennai Airport', type: 'Airport', pods: 20, rating: 4.7, open: '24/7' },
      { name: 'Chennai Central', type: 'Railway', pods: 16, rating: 4.6, open: '24/7' },
      { name: 'OMR', type: 'IT Corridor', pods: 14, rating: 4.5, open: '7AM-11PM' },
    ],
  },
  {
    city: 'Hyderabad',
    state: 'Telangana',
    spots: [
      { name: 'RGIA Airport', type: 'Airport', pods: 22, rating: 4.8, open: '24/7' },
      { name: 'HITEC City', type: 'IT Park', pods: 16, rating: 4.7, open: '6AM-12AM' },
      { name: 'Gachibowli', type: 'Business Hub', pods: 10, rating: 4.6, open: '7AM-11PM' },
    ],
  },
  {
    city: 'Pune',
    state: 'Maharashtra',
    spots: [
      { name: 'Pune Airport', type: 'Airport', pods: 12, rating: 4.6, open: '24/7' },
      { name: 'Hinjewadi', type: 'IT Park', pods: 14, rating: 4.7, open: '6AM-12AM' },
      { name: 'Kharadi', type: 'IT Park', pods: 10, rating: 4.5, open: '7AM-11PM' },
    ],
  },
];

const upcomingCities = ['Kolkata', 'Ahmedabad', 'Jaipur', 'Lucknow', 'Kochi', 'Goa', 'Chandigarh', 'Indore'];

const locationTypes = [
  { label: 'Airports', icon: Plane },
  { label: 'Railway stations', icon: TrainFront },
  { label: 'City hubs', icon: Building2 },
  { label: 'Business districts', icon: Layers3 },
];

const reasons = [
  { icon: Plane, title: 'Airport pods', text: 'Rest between flights in a secure, comfortable pod.' },
  { icon: TrainFront, title: 'Railway pods', text: 'Freshen up or wait comfortably at major stations.' },
  { icon: Building2, title: 'City pod hotels', text: 'Affordable pod stays in well-connected city locations.' },
  { icon: BedDouble, title: 'Pods + rooms', text: 'Choose a sleep pod or a private room at the same property.' },
  { icon: Clock3, title: 'Flexible durations', text: 'Book by the hour or overnight, whichever suits your trip.' },
];

const expansion = [
  'More airport and railway locations',
  'New city pod hotels in top metros',
  'Business district and tech hub locations',
  'Wider coverage across key transit points',
];

const faqs = [
  { q: 'Which cities have Naploo pod stays?', a: 'Browse the cities listed above. New locations are added as partners join the network.' },
  { q: 'Are there pod stays at airports and railway stations?', a: 'Yes. Many listed locations are at airports and major railway stations. Open a location to see its details.' },
  { q: 'How can I find pod locations near me?', a: 'Use the search at the top of this page with a city, airport or station name, then compare available stays.' },
  { q: 'Can I book pods and rooms at the same property?', a: 'Some properties offer both sleep pods and private rooms. Each listing shows what is available.' },
];

export default function LocationsPage() {
  return (
    <div className={ui.frame}>
      <PageHero
        title="Pod stays, everywhere you travel."
        subtitle="Find and book sleep pods and pod hotels at airports, stations, city hubs and business districts across India."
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
          <h2 className={ui.h2}>Explore by location type</h2>
          <div className={s.types}>
            {locationTypes.map(({ label, icon: Icon }) => (
              <Link key={label} href={`/search?mode=pods&location=${encodeURIComponent(label)}`}>
                <Icon size={18} /> {label}
              </Link>
            ))}
          </div>
        </section>

        <section>
          <div className={s.head}>
            <div>
              <h2 className={ui.h2}>Featured destinations</h2>
              <p className={ui.lead}>Popular cities with pod stays.</p>
            </div>
          </div>
          {locations.map((location) => (
            <article key={location.city} className={s.cityRow}>
              <div className={s.cityTile}>
                <h3>{location.city}</h3>
                <p>{location.state}</p>
                <span>{location.spots.reduce((acc, spot) => acc + spot.pods, 0)} pods</span>
              </div>
              <div className={s.spots}>
                {location.spots.map((spot) => (
                  <Link key={spot.name} href="/pods" className={s.spot}>
                    <div>
                      <h4>{spot.name}</h4>
                      <small>
                        {spot.type} <span aria-hidden="true">·</span>
                        <Clock size={13} /> {spot.open}
                      </small>
                    </div>
                    <div className={s.spotMeta}>
                      <div className={s.rating}><Star size={15} fill="currentColor" /> {spot.rating}</div>
                      {spot.pods} pods
                    </div>
                  </Link>
                ))}
              </div>
            </article>
          ))}
        </section>

        <section>
          <h2 className={ui.h2}>Why book at Naploo locations</h2>
          <p className={ui.lead}>Pod stays and pod hotels in places where you need rest.</p>
          <div className={`${ui.grid} ${ui.grid5}`}>
            {reasons.map(({ icon: Icon, title, text }) => (
              <div key={title} className={ui.tile}>
                <Icon size={26} />
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2 className={ui.h2}>Destination explorer</h2>
          <p className={ui.lead}>Discover pod stays by city, airport or station.</p>
          <form className={s.explorer} action="/search" method="get">
            <input type="hidden" name="mode" value="pods" />
            <label>
              <Search size={20} />
              <input name="location" aria-label="Search a city or location" placeholder="e.g. Delhi, IGI Airport, Whitefield" />
            </label>
            <button type="submit">Explore</button>
          </form>
        </section>

        <section className={`${ui.panel} ${s.expand}`}>
          <div>
            <h2>A growing network of pod stays.</h2>
            <p>Naploo is expanding to more cities. Coming soon to the cities below.</p>
            <div className={s.chips}>
              {upcomingCities.map((city) => (
                <span key={city}>{city}</span>
              ))}
            </div>
            <p style={{ marginTop: 16 }}>
              <Link className={ui.btn} href="/partner">Partner with Naploo <ArrowRight size={16} /></Link>
            </p>
          </div>
          <div>
            <h3 style={{ margin: '0 0 12px', color: '#17301f' }}>Expansion focus</h3>
            <ul>
              {expansion.map((item) => (
                <li key={item}><Check size={18} /> {item}</li>
              ))}
            </ul>
          </div>
        </section>

        <section>
          <h2 className={ui.h2}>Frequently asked questions</h2>
          <div className={s.faqs}>
            {faqs.map(({ q, a }) => (
              <details key={q}>
                <summary>{q} <ChevronDown size={18} /></summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </section>
      </div>

      <PortalCta
        title="Ready to rest better across India?"
        text="Find, book and stay at Naploo sleep pods and pod hotels in top travel locations."
        href="/search?mode=pods"
        label="Search destinations"
      />
    </div>
  );
}
