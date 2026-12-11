'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { GlassCard } from '@/components/ui/GlassCard';
import ImageSlider from '@/components/ui/ImageSlider';
import SearchBar from '@/components/search/SearchBar';
import { api } from '@/lib/api';
import { searchHotels } from '@/lib/naploo';
import type { Property } from '@/components/pods/PropertyCard';
import { Search, Smartphone, KeyRound, Moon, Snowflake, Tv, Plug, VolumeX, BedDouble, Download, Users, MapPin, Star, Clock, ShieldCheck, Zap, Check, Plane, TrainFront, Hospital, ShoppingBag, Building2, GraduationCap } from 'lucide-react';

type PartnerProperty = {
  id: string;
  name: string;
  type: 'hotel' | 'homestay';
  city: string;
  rating: number;
  pods: number;
  rooms: number;
  podPrice: number;
  roomPrice: number;
  images: string[];
};

type CityLocation = {
  name: string;
  city: string;
  state?: string;
  pods: number;
  rating: number;
};

const toPartnerProperty = (p: Property): PartnerProperty => ({
  id: p.id,
  name: p.name,
  type: p.type,
  city: p.city,
  rating: p.rating || 0,
  pods: p.podsCount || 0,
  rooms: p.roomsCount || 0,
  podPrice: p.podStartPrice || 0,
  roomPrice: p.roomStartPrice || 0,
  images: p.images,
});

// Pod Series Data with actual images
const podSeries = [
  {
    name: 'Space Series',
    tagline: 'Quiet hourly rest',
    description: 'Private capsule design with clean bedding, controlled air flow, and secure access.',
    price: '₹150',
    images: [
      '/Pods_Images/Space Series/"SPACE"series -Horizontal single:double bed.png',
      '/Pods_Images/Galaxy Series/Galaxy Series Horizontal single:double bed.png',
      '/Pods_Images/COSMOS series/"COSMOS"series -Horizontal:Verticalsingle bed main.png',
      '/Pods_Images/For Website main images/Main Pods Image.png',
    ],
    gradient: 'from-slate-700 via-teal-700 to-emerald-700',
    features: ['Climate Control', 'LED Ambient', 'USB-C Ports', 'Smart Lock'],
  },
  {
    name: 'Galaxy Series',
    tagline: 'Comfort for longer halts',
    description: 'Horizontal pods with more room to stretch, charge devices, and reset between trips.',
    price: '₹180',
    images: [
      '/Pods_Images/Galaxy Series/Galaxy Series Horizontal single:double bed.png',
      '/Pods_Images/Space Series/"SPACE"series -Horizontal single:double bed.png',
      '/Pods_Images/COSMOS series/"COSMOS"series -Horizontal:Verticalsingle bed main.png',
      '/Pods_Images/E-sports series/"E-sports"series -Horizontal single bed main.png',
    ],
    gradient: 'from-teal-700 via-cyan-700 to-slate-700',
    features: ['HD Display', 'WiFi 6', 'Air Purifier', 'Premium Bedding'],
  },
  {
    name: 'Cosmos Series',
    tagline: 'Simple, private, dependable',
    description: 'Minimal pod layouts for solo travelers who need privacy without a full hotel booking.',
    price: '₹200',
    images: [
      '/Pods_Images/COSMOS series/"COSMOS"series -Horizontal:Verticalsingle bed main.png',
      '/Pods_Images/BACK TO FUTURE 2047 series/"BACK TO FUTURE 2047"series -Horizontal:Verticalsingle bed main.png',
      '/Pods_Images/Galaxy Series/Galaxy Series Horizontal single:double bed.png',
      '/Pods_Images/wooden series/"wooden"series -Horizontal single bed:Vertical single bed main.png',
    ],
    gradient: 'from-slate-700 via-teal-700 to-cyan-700',
    features: ['Noise Cancelling', 'Aromatherapy', 'Smart Mirror', 'Mini Safe'],
  },
  {
    name: 'Back to Future 2047',
    tagline: 'Premium private capsule',
    description: 'A stronger capsule setup for travelers who need a longer, quieter rest window.',
    price: '₹250',
    images: [
      '/Pods_Images/BACK TO FUTURE 2047 series/"BACK TO FUTURE 2047"series -Horizontal:Verticalsingle bed main.png',
      '/Pods_Images/E-sports series/"E-sports"series -Horizontal single bed main.png',
      '/Pods_Images/Made in India T1/Main.jpg',
      '/Pods_Images/ABS Flagship Series/ABS Single Vertical.png',
    ],
    gradient: 'from-emerald-600 via-teal-600 to-cyan-600',
    features: ['Secure Lock', 'Private Ventilation', 'Display Panel', 'Reading Light'],
  },
];

// How It Works
const steps = [
  {
    step: '01',
    title: 'Find Your Pod',
    description: 'Search pods near airports, railway stations, or city centers.',
    Icon: Search,
  },
  {
    step: '02',
    title: 'Book Instantly',
    description: 'Select your duration - 1 hour to 12 hours. Book on the go.',
    Icon: Smartphone,
  },
  {
    step: '03',
    title: 'Get Access Code',
    description: 'Receive a unique OTP on your phone to unlock your pod.',
    Icon: KeyRound,
  },
  {
    step: '04',
    title: 'Rest & Recharge',
    description: 'Enjoy premium amenities. Extend anytime with one tap.',
    Icon: Moon,
  },
];

// Testimonials
const testimonials = [
  {
    name: 'Vikram Mehta',
    role: 'Business Consultant',
    text: 'The Space Series pod at Mumbai Airport was clean, private, and exactly what I needed during my 6-hour layover.',
    rating: 5,
  },
  {
    name: 'Priya Sharma',
    role: 'Software Engineer',
    text: 'As a frequent traveler, Naploo has become my go-to for quick rest. The Galaxy pods have amazing WiFi and smart features!',
    rating: 5,
  },
  {
    name: 'Arjun Reddy',
    role: 'Medical Professional',
    text: 'After long hospital shifts, I need quality rest before driving home. The Cosmos pod near my hospital is a lifesaver.',
    rating: 5,
  },
];


export default function HomePage() {
  const [partnerProperties, setPartnerProperties] = useState<PartnerProperty[]>([]);
  const [locations, setLocations] = useState<CityLocation[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    async function loadHomepageData() {
      setIsLoading(true);
      const [propertiesResult, citiesResult] = await Promise.all([
        searchHotels({ sortBy: 'rating' }),
        api.get<{ success: boolean; cities: Array<{ city: string; state?: string; count: number }> }>('/api/v1/cities'),
      ]);

      if (!mounted) return;

      const nextProperties = propertiesResult.slice(0, 8).map(toPartnerProperty);
      setPartnerProperties(nextProperties);

      const cityRows = citiesResult.data?.cities ?? [];
      const podCountByCity = new Map<string, number>();
      const ratingByCity = new Map<string, { sum: number; count: number }>();

      for (const property of nextProperties) {
        podCountByCity.set(property.city, (podCountByCity.get(property.city) ?? 0) + property.pods);
        const rating = ratingByCity.get(property.city) ?? { sum: 0, count: 0 };
        if (property.rating > 0) {
          rating.sum += property.rating;
          rating.count += 1;
        }
        ratingByCity.set(property.city, rating);
      }

      setLocations(
        cityRows.slice(0, 6).map((city) => {
          const rating = ratingByCity.get(city.city);
          return {
            name: city.city,
            city: city.state ? `${city.city}, ${city.state}` : city.city,
            state: city.state,
            pods: podCountByCity.get(city.city) ?? 0,
            rating: rating?.count ? Math.round((rating.sum / rating.count) * 10) / 10 : 0,
          };
        })
      );
      setIsLoading(false);
    }

    loadHomepageData();
    return () => {
      mounted = false;
    };
  }, []);

  const totalPods = partnerProperties.reduce((sum, property) => sum + property.pods, 0);
  const averageRating = partnerProperties.filter((property) => property.rating > 0);
  const platformStats = [
    { value: isLoading ? '...' : `${partnerProperties.length}+`, label: 'Active Partners', Icon: Users },
    { value: isLoading ? '...' : `${totalPods}+`, label: 'Pods Listed', Icon: BedDouble },
    { value: isLoading ? '...' : `${locations.length}+`, label: 'Cities', Icon: MapPin },
    {
      value: isLoading || !averageRating.length
        ? '...'
        : `${(averageRating.reduce((sum, property) => sum + property.rating, 0) / averageRating.length).toFixed(1)}`,
      label: 'Average Rating',
      Icon: Star,
    },
  ];

  return (
    <main className="min-h-screen bg-cream-50 text-slate-800 overflow-x-hidden">

      {/* Hero Section: full-bleed pod photo, search card on top */}
      <section className="relative isolate overflow-hidden pt-28 sm:pt-32 pb-8 sm:pb-12 text-white bg-[#041c1b]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/pods/home/pod-corridor.jpg"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 -z-20 h-full w-full object-cover object-[75%_center]"
          fetchPriority="high"
        />
        <div className="absolute inset-0 -z-10 bg-[#041c1b]/80 lg:hidden" />
        <div className="absolute inset-0 -z-10 hidden lg:block bg-[linear-gradient(90deg,rgba(4,28,27,0.94)_0%,rgba(4,28,27,0.78)_38%,rgba(4,28,27,0.1)_100%)]" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h1 className="font-display text-[2.4rem] sm:text-6xl xl:text-[4.25rem] font-extrabold leading-[1.02] tracking-tight max-w-3xl text-balance">
            Rest anywhere. Book by the hour.
          </h1>
          <p className="mt-4 sm:mt-5 text-base sm:text-xl text-white/80 max-w-2xl leading-relaxed">
            Private sleep pods at airports, railway stations and partner hotels. Book for 1 to 12 hours.
          </p>

          <div className="mt-7 sm:mt-9 max-w-5xl">
            <Suspense fallback={<div className="h-40 bg-white rounded-3xl shadow-2xl border border-gray-100 animate-pulse" />}>
              <SearchBar variant="hero" />
            </Suspense>
            <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
              <span className="text-white/70">Popular:</span>
              {['Mumbai', 'Delhi', 'Bangalore', 'Jaipur', 'Goa'].map((c) => (
                <Link
                  key={c}
                  href={`/search?location=${encodeURIComponent(c)}&mode=pods`}
                  className="px-3.5 py-1.5 rounded-full bg-white/10 border border-white/25 text-white/90 hover:bg-white/20 hover:text-white transition-colors"
                >
                  {c}
                </Link>
              ))}
            </div>
          </div>

          <ul className="mt-8 grid gap-4 sm:grid-cols-3 max-w-4xl">
            {[
              { Icon: Clock, title: 'Hourly stays', sub: '1 to 12 hours' },
              { Icon: ShieldCheck, title: 'Safe and private', sub: 'Your own lockable pod' },
              { Icon: Zap, title: 'Instant access', sub: 'Book, get an OTP, and sleep' },
            ].map(({ Icon, title, sub }) => (
              <li key={title} className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/12 border border-white/20">
                  <Icon className="h-5 w-5 text-teal-200" aria-hidden="true" />
                </span>
                <span>
                  <span className="block text-base font-semibold">{title}</span>
                  <span className="block text-sm text-white/70">{sub}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Stats Bar */}
      <section className="relative py-8 sm:py-12 border-y border-cream-200 bg-cream-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-8">
            {platformStats.map((stat, i) => (
              <div key={i} className="flex flex-col items-center text-center">
                <div className="inline-flex items-center justify-center w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-primary-50 text-primary-600 mb-2 sm:mb-3">
                  <stat.Icon className="w-5 h-5 sm:w-6 sm:h-6" />
                </div>
                <p className="text-2xl sm:text-3xl md:text-4xl font-display font-bold text-slate-900 mb-1">{stat.value}</p>
                <p className="text-slate-500 text-xs sm:text-sm">{stat.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Partner Rest, close to where you are Section */}
      <section className="relative py-16 sm:py-24 overflow-hidden bg-cream-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Section Header */}
          <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between mb-8 sm:mb-12 gap-4">
            <div>
              <span className="inline-block px-3 sm:px-4 py-1.5 sm:py-2 bg-primary-50 border border-primary-200 rounded-full text-xs sm:text-sm text-primary-600 mb-3 sm:mb-4">
                Places to rest
              </span>
              <h2 className="text-3xl sm:text-4xl lg:text-5xl font-display font-bold text-slate-800">
                Rest, close to where you are
              </h2>
              <p className="text-slate-500 mt-2 text-sm sm:text-base">Book pods hourly or rooms for your stay</p>
            </div>
            <Link
              href="/search"
              className="text-primary-600 hover:text-primary-700 font-medium flex items-center gap-2 transition-colors text-sm sm:text-base"
            >
              View All Properties
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
              </svg>
            </Link>
          </div>

          {/* Horizontal Scrolling Properties */}
          <div className="relative">
            <div className="flex gap-4 sm:gap-6 overflow-x-auto pb-4 sm:pb-6 scrollbar-hide snap-x snap-mandatory">
              {isLoading && Array.from({ length: 4 }).map((_, index) => (
                <GlassCard key={index} className="flex-shrink-0 w-[280px] sm:w-[350px] h-[360px] animate-pulse" />
              ))}
              {!isLoading && partnerProperties.length === 0 && (
                <GlassCard className="w-full p-6 text-center text-slate-500">
                  Live partner data is not available right now.
                </GlassCard>
              )}
              {!isLoading && partnerProperties.map((property) => (
                <Link
                  key={property.id}
                  href={`/property/${property.id}`}
                  className="flex-shrink-0 w-[280px] sm:w-[350px] snap-start"
                >
                  <GlassCard className="overflow-hidden group cursor-pointer h-full">
                    {/* Image Slider */}
                    <div className="relative h-40 sm:h-52">
                      <ImageSlider
                        images={property.images}
                        alt={property.name}
                        className="h-full rounded-t-xl"
                        autoPlay={true}
                        interval={4000}
                      />
                      
                      {/* Type Badge */}
                      <div className={`absolute top-3 sm:top-4 left-3 sm:left-4 px-2.5 py-1 rounded-md text-white text-[11px] sm:text-xs font-semibold shadow-sm ${
                        property.type === 'hotel'
                          ? 'bg-primary-600'
                          : 'bg-emerald-600'
                      }`}>
                        {property.type === 'hotel' ? 'Hotel' : 'Homestay'}
                      </div>

                      {/* Rating */}
                      {property.rating > 0 && (
                        <div className="absolute top-3 sm:top-4 right-3 sm:right-4 px-2 py-1 rounded-md bg-emerald-600 text-white text-[11px] sm:text-xs font-semibold flex items-center gap-1 shadow-sm">
                          <Star className="w-3 h-3 fill-current" /> {property.rating}
                        </div>
                      )}
                    </div>

                    {/* Details */}
                    <div className="p-4 sm:p-5">
                      <div className="flex items-center gap-2 text-slate-500 text-xs sm:text-sm mb-1">
                        <svg className="w-3 h-3 sm:w-4 sm:h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                        </svg>
                        {property.city}
                      </div>

                      <h3 className="text-base sm:text-lg font-semibold text-slate-800 mb-2 sm:mb-3 group-hover:text-primary-600 transition-colors line-clamp-1">
                        {property.name}
                      </h3>

                      {/* Availability Badges */}
                      <div className="flex flex-wrap gap-1.5 sm:gap-2 mb-2 sm:mb-3">
                        <span className="px-2 py-0.5 sm:py-1 bg-primary-50 text-primary-600 rounded text-[10px] sm:text-xs font-medium">
                          {property.pods} Pods{property.podPrice > 0 ? ` • ₹${property.podPrice}/hr` : ''}
                        </span>
                        {property.rooms > 0 && (
                          <span className="px-2 py-0.5 sm:py-1 bg-teal-50 text-teal-600 rounded text-[10px] sm:text-xs font-medium">
                            {property.rooms} Rooms{property.roomPrice > 0 ? ` • ₹${property.roomPrice}/night` : ''}
                          </span>
                        )}
                      </div>

                      {/* CTA */}
                      <div className="flex items-center justify-between pt-2 sm:pt-3 border-t border-gray-100">
                        <span className="text-xs sm:text-sm text-slate-400">View details</span>
                        <svg className="w-4 h-4 sm:w-5 sm:h-5 text-primary-600 group-hover:translate-x-1 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                        </svg>
                      </div>
                    </div>
                  </GlassCard>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Pod Series Section */}
      <section className="relative py-14 sm:py-20 bg-cream-50">
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 mb-8 sm:mb-10">
            <h2 className="text-3xl sm:text-4xl font-display font-bold text-slate-900">Our sleep pod series</h2>
            <p className="text-base text-slate-600 max-w-md">
              Pick the pod that suits your rest, from a short nap to a full night.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            {podSeries.map((pod) => (
              <article
                key={pod.name}
                className="group flex flex-col overflow-hidden rounded-2xl bg-white border border-cream-200 shadow-sm hover:shadow-lg transition-shadow"
              >
                <div className="relative aspect-[4/3] overflow-hidden bg-slate-900">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={pod.images[0]}
                    alt={`${pod.name} sleep pod`}
                    loading="lazy"
                    className="h-full w-full object-cover scale-[1.12] transition-transform duration-500 group-hover:scale-[1.18]"
                  />
                </div>
                <div className="flex flex-1 flex-col p-4 sm:p-5">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-display text-xl font-bold text-slate-900">{pod.name}</h3>
                    <span className="shrink-0 rounded-full bg-gold-300/40 px-2.5 py-1 text-sm font-bold text-gold-700">
                      {pod.price}
                      <span className="font-medium">/hr</span>
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-slate-600">{pod.tagline}</p>
                  <ul className="mt-3 grid gap-1.5 text-sm text-slate-700">
                    {pod.features.slice(0, 3).map((feature) => (
                      <li key={feature} className="flex items-center gap-2">
                        <Check className="h-4 w-4 shrink-0 text-primary-600" aria-hidden="true" />
                        {feature}
                      </li>
                    ))}
                  </ul>
                  <Link
                    href={`/pods?series=${pod.name.toLowerCase().replace(/\s+/g, '-')}`}
                    className="mt-auto pt-5"
                  >
                    <span className="flex items-center justify-center rounded-xl bg-primary-600 px-4 py-3 text-base font-semibold text-white transition-colors group-hover:bg-primary-700">
                      Book now
                    </span>
                  </Link>
                </div>
              </article>
            ))}
          </div>

          <div className="mt-8 text-center">
            <Link href="/pods" className="inline-flex items-center gap-2 text-base font-semibold text-primary-700 hover:text-primary-800">
              View all pods
            </Link>
          </div>
        </div>
      </section>

      {/* Where you'll find Naploo */}
      <section className="relative py-12 sm:py-16 bg-cream-100">
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 mb-8">
            <h2 className="text-3xl sm:text-4xl font-display font-bold text-slate-900">Where you will find Naploo</h2>
            <p className="text-base text-slate-600 max-w-md">Places where people wait, travel and work long hours.</p>
          </div>
          <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
            {[
              { Icon: Plane, label: 'Airports', href: '/search?location=airport&mode=pods' },
              { Icon: TrainFront, label: 'Railway stations', href: '/search?location=railway&mode=pods' },
              { Icon: Hospital, label: 'Hospitals', href: '/search?location=hospital&mode=pods' },
              { Icon: ShoppingBag, label: 'Malls', href: '/search?location=mall&mode=pods' },
              { Icon: Building2, label: 'Corporate parks', href: '/search?location=corporate&mode=pods' },
              { Icon: GraduationCap, label: 'Universities', href: '/search?location=university&mode=pods' },
            ].map(({ Icon, label, href }) => (
              <li key={label}>
                <Link
                  href={href}
                  className="flex h-full flex-col items-center justify-center gap-3 rounded-2xl bg-[#06302e] px-3 py-6 text-center text-white transition-colors hover:bg-[#0b4643]"
                >
                  <Icon className="h-8 w-8 text-teal-200" aria-hidden="true" />
                  <span className="text-base font-semibold">{label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Pod Interior Showcase */}
      <section className="relative py-16 sm:py-24 bg-cream-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-2 gap-8 sm:gap-12 items-center">
            {/* Image Grid */}
            <div className="grid grid-cols-2 gap-3 sm:gap-4">
              <div className="space-y-3 sm:space-y-4">
                <div className="rounded-xl sm:rounded-2xl overflow-hidden border border-gray-200 shadow-sm">
                  <div className="aspect-[3/4] relative">
                    <Image
                      src="/Pods_Images/For Website main images/inside 2.png"
                      alt="Pod Interior"
                      fill
                      className="object-cover"
                    />
                  </div>
                </div>
                <div className="rounded-xl sm:rounded-2xl overflow-hidden border border-gray-200 shadow-sm">
                  <div className="aspect-square relative">
                    <Image
                      src="/Pods_Images/For Website main images/interior looks.png"
                      alt="Pod Interior View"
                      fill
                      className="object-cover"
                    />
                  </div>
                </div>
              </div>
              <div className="space-y-3 sm:space-y-4 pt-6 sm:pt-8">
                <div className="rounded-xl sm:rounded-2xl overflow-hidden border border-gray-200 shadow-sm">
                  <div className="aspect-square relative">
                    <Image
                      src="/Pods_Images/For Website main images/pod view.png"
                      alt="Pod View"
                      fill
                      className="object-cover"
                    />
                  </div>
                </div>
                <div className="rounded-xl sm:rounded-2xl overflow-hidden border border-gray-200 shadow-sm">
                  <div className="aspect-[3/4] relative">
                    <Image
                      src="/Pods_Images/For Website main images/interior looks2.png"
                      alt="Pod Interior 2"
                      fill
                      className="object-cover"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Content */}
            <div>
              <span className="inline-block px-3 sm:px-4 py-1.5 sm:py-2 bg-primary-50 border border-primary-200 rounded-full text-xs sm:text-sm text-primary-600 mb-3 sm:mb-4">
                Premium Amenities
              </span>
              <h2 className="text-3xl sm:text-4xl lg:text-5xl font-display font-bold text-slate-800 mb-4 sm:mb-6">
                Every Detail
                <br />
                <span className="gradient-text">Designed for Rest</span>
              </h2>
              <p className="text-sm sm:text-base lg:text-lg text-slate-500 mb-6 sm:mb-8">
                Step inside a world of comfort. Our pods feature premium bedding, 
                climate control, ambient lighting, and smart technology.
              </p>

              {/* Amenities List */}
              <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:gap-4 mb-6 sm:mb-8">
                {[
                  { Icon: Snowflake, name: 'Climate Control', desc: 'Perfect temperature' },
                  { Icon: Tv, name: 'Smart Display', desc: 'Entertainment ready' },
                  { Icon: Plug, name: 'USB-C Charging', desc: 'Fast power delivery' },
                  { Icon: Moon, name: 'Ambient Lighting', desc: 'Mood settings' },
                  { Icon: VolumeX, name: 'Sound Insulated', desc: 'Peaceful quiet' },
                  { Icon: BedDouble, name: 'Premium Bedding', desc: 'Fresh linens always' },
                ].map((amenity) => (
                  <div key={amenity.name} className="flex items-start gap-2 sm:gap-3 p-2.5 sm:p-3 lg:p-4 bg-white rounded-lg sm:rounded-xl border border-gray-200 shadow-sm">
                    <span className="inline-flex items-center justify-center w-9 h-9 lg:w-10 lg:h-10 rounded-lg bg-primary-50 text-primary-600 shrink-0">
                      <amenity.Icon className="w-4 h-4 lg:w-5 lg:h-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-800 text-xs sm:text-sm lg:text-base truncate">{amenity.name}</p>
                      <p className="text-[10px] sm:text-xs lg:text-sm text-slate-400 truncate">{amenity.desc}</p>
                    </div>
                  </div>
                ))}
              </div>

              <Link
                href="/pods"
                className="inline-flex items-center gap-2 px-6 sm:px-8 py-3 sm:py-4 bg-gradient-to-r from-primary-600 to-teal-600 text-white font-semibold rounded-lg sm:rounded-xl hover:shadow-glow transition-all text-sm sm:text-base"
              >
                Book Your Pod
                <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                </svg>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="relative py-16 sm:py-24 bg-cream-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Section Header */}
          <div className="text-center mb-10 sm:mb-16">
            <span className="inline-block px-3 sm:px-4 py-1.5 sm:py-2 bg-teal-50 border border-teal-200 rounded-full text-xs sm:text-sm text-teal-600 mb-3 sm:mb-4">
              Simple Process
            </span>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-display font-bold text-slate-800 mb-3 sm:mb-4">
              Book in 60 Seconds
            </h2>
            <p className="text-sm sm:text-base lg:text-lg text-slate-500 max-w-2xl mx-auto">
              No queues, no paperwork. Just find, book, and rest.
            </p>
          </div>

          {/* Steps */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-6">
            {steps.map((step, index) => (
              <div key={step.step} className="relative group">
                {/* Connector Line */}
                {index < steps.length - 1 && (
                  <div className="hidden lg:block absolute top-12 left-full w-full h-0.5 bg-gradient-to-r from-primary-500/50 to-transparent z-0" />
                )}
                
                <GlassCard className="p-4 sm:p-5 lg:p-6 text-center h-full relative z-10">
                  {/* Step Number */}
                  <div className="absolute -top-2 sm:-top-3 left-1/2 -translate-x-1/2 px-2 sm:px-3 py-0.5 sm:py-1 bg-gradient-to-r from-primary-500 to-teal-500 rounded-full text-[10px] sm:text-xs font-bold text-white">
                    Step {step.step}
                  </div>
                  
                  {/* Icon */}
                  <div className="inline-flex items-center justify-center w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-br from-primary-500 to-teal-600 text-white mb-2 sm:mb-3 lg:mb-4 mt-3 sm:mt-4">
                    <step.Icon className="w-6 h-6 sm:w-7 sm:h-7" />
                  </div>
                  
                  {/* Content */}
                  <h3 className="text-sm sm:text-base lg:text-lg font-display font-bold text-slate-800 mb-1 sm:mb-2">
                    {step.title}
                  </h3>
                  <p className="text-[10px] sm:text-xs lg:text-sm text-slate-500 leading-relaxed">
                    {step.description}
                  </p>
                </GlassCard>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Locations Section */}
      <section className="relative py-16 sm:py-24 bg-cream-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Section Header */}
          <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between mb-8 sm:mb-12 gap-4">
            <div>
              <span className="inline-block px-3 sm:px-4 py-1.5 sm:py-2 bg-primary-50 border border-primary-200 rounded-full text-xs sm:text-sm text-primary-600 mb-3 sm:mb-4">
                Nationwide Network
              </span>
              <h2 className="text-3xl sm:text-4xl lg:text-5xl font-display font-bold text-slate-800">
                Top Locations
              </h2>
            </div>
            <Link
              href="/pods"
              className="text-primary-600 hover:text-primary-700 font-medium flex items-center gap-2 transition-colors text-sm sm:text-base"
            >
              View All Locations
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
              </svg>
            </Link>
          </div>

          {/* Locations Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 lg:gap-6">
            {isLoading && Array.from({ length: 6 }).map((_, index) => (
              <GlassCard key={index} className="h-32 animate-pulse" />
            ))}
            {!isLoading && locations.length === 0 && (
              <GlassCard className="col-span-2 lg:col-span-3 p-6 text-center text-slate-500">
                Live city data is not available right now.
              </GlassCard>
            )}
            {!isLoading && locations.map((location) => (
              <Link
                key={location.name}
                href={`/pods?location=${location.name.toLowerCase().replace(/\s+/g, '-')}`}
              >
                <GlassCard className="p-4 sm:p-5 lg:p-6 group cursor-pointer h-full">
                  <div className="flex items-start justify-between mb-2 sm:mb-3 lg:mb-4 gap-2">
                    <div className="min-w-0">
                      <h3 className="text-sm sm:text-base lg:text-lg font-semibold text-slate-800 group-hover:text-primary-600 transition-colors truncate">
                        {location.name}
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-400">{location.city}</p>
                    </div>
                    {location.rating > 0 && (
                      <div className="flex items-center gap-1 text-amber-500 flex-shrink-0">
                        <span className="text-xs sm:text-sm">★</span>
                        <span className="text-slate-700 font-medium text-xs sm:text-sm">{location.rating}</span>
                      </div>
                    )}
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] sm:text-xs lg:text-sm text-slate-400">
                      {location.pods > 0 ? `${location.pods} pods available` : 'Partner locations available'}
                    </span>
                    <svg className="w-4 h-4 sm:w-5 sm:h-5 text-slate-300 group-hover:text-primary-600 group-hover:translate-x-1 transition-all" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                    </svg>
                  </div>
                </GlassCard>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section className="relative py-16 sm:py-24 bg-cream-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Section Header */}
          <div className="text-center mb-10 sm:mb-16">
            <span className="inline-block px-3 sm:px-4 py-1.5 sm:py-2 bg-primary-50 border border-primary-200 rounded-full text-xs sm:text-sm text-primary-600 mb-3 sm:mb-4">
              Customer Stories
            </span>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-display font-bold text-slate-800 mb-3 sm:mb-4">
              Loved by Travelers
            </h2>
            <p className="text-sm sm:text-base lg:text-lg text-slate-500">
              Join thousands who trust Naploo for quality rest
            </p>
          </div>

          {/* Testimonials Grid */}
          <div className="grid md:grid-cols-3 gap-4 sm:gap-6 lg:gap-8">
            {testimonials.map((t, i) => (
              <GlassCard key={i} className="p-5 sm:p-6 lg:p-8">
                {/* Rating */}
                <div className="flex gap-0.5 sm:gap-1 mb-3 sm:mb-4">
                  {Array.from({ length: t.rating }).map((_, j) => (
                    <span key={j} className="text-amber-400 text-sm sm:text-base">★</span>
                  ))}
                </div>
                
                {/* Quote */}
                <p className="text-slate-600 mb-4 sm:mb-6 leading-relaxed text-xs sm:text-sm lg:text-base">
                  &quot;{t.text}&quot;
                </p>
                
                {/* Author */}
                <div className="flex items-center gap-3 sm:gap-4">
                  <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-gradient-to-br from-primary-500 to-teal-500 flex items-center justify-center text-white font-bold text-sm sm:text-base">
                    {t.name.charAt(0)}
                  </div>
                  <div>
                    <p className="font-semibold text-slate-800 text-sm sm:text-base">{t.name}</p>
                    <p className="text-xs sm:text-sm text-slate-400">{t.role}</p>
                  </div>
                </div>
              </GlassCard>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="relative py-14 sm:py-20 bg-cream-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid gap-5 lg:grid-cols-2">
          {[
            {
              title: 'Turn unused space into income',
              body: 'Have space at an airport, station, hospital or mall? Host Naploo pods and earn from short stays.',
              cta: 'Become a partner',
              href: '/partner',
              img: '/pods/home/pod-outside.jpg',
              alt: 'Naploo sleep pod, outside view',
            },
            {
              title: 'Buy premium pods. Earn either way.',
              body: 'Own pods and earn from hourly bookings. See the options and returns before you decide.',
              cta: 'See how it works',
              href: '/investor',
              img: '/pods/home/pod-inside.jpg',
              alt: 'Inside a Naploo sleep pod',
            },
          ].map((card) => (
            <div key={card.title} className="grid sm:grid-cols-[1.2fr_1fr] overflow-hidden rounded-3xl bg-white border border-cream-200">
              <div className="flex flex-col p-6 sm:p-8">
                <h3 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 text-balance">{card.title}</h3>
                <p className="mt-3 text-base text-slate-600 leading-relaxed">{card.body}</p>
                <Link
                  href={card.href}
                  className="mt-6 inline-flex w-fit items-center rounded-xl bg-primary-600 px-5 py-3 text-base font-semibold text-white transition-colors hover:bg-primary-700"
                >
                  {card.cta}
                </Link>
              </div>
              <div className="relative min-h-[180px]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={card.img} alt={card.alt} loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="relative py-16 sm:py-24 overflow-hidden bg-[linear-gradient(135deg,#0f172a_0%,#164e63_55%,#134e4a_100%)] text-white">
        <div className="absolute inset-0">
          <div className="absolute inset-0 bg-gradient-to-r from-primary-600/10 via-teal-600/10 to-cyan-600/10" />
        </div>

        <div className="relative max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-3xl sm:text-4xl lg:text-5xl xl:text-6xl font-display font-bold text-white mb-4 sm:mb-6">
            Ready to rest better?
          </h2>
          <p className="text-sm sm:text-base lg:text-lg text-white/60 max-w-2xl mx-auto mb-8 sm:mb-10">
            Book your first pod today and discover why thousands of travelers 
            choose Naploo for quality rest.
          </p>

          <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 justify-center">
            <Link
              href="/pods"
              className="px-6 sm:px-8 py-3 sm:py-4 bg-gradient-to-r from-gold-400 to-gold-500 text-slate-900 font-bold rounded-xl sm:rounded-2xl hover:shadow-glow-lg transition-all duration-300 text-sm sm:text-base"
            >
              Check availability
            </Link>
            <Link
              href="/signup"
              className="px-6 sm:px-8 py-3 sm:py-4 bg-white/10 backdrop-blur-xl border border-white/20 text-white font-semibold rounded-xl sm:rounded-2xl hover:bg-white/20 transition-all text-sm sm:text-base"
            >
              Create Free Account
            </Link>
          </div>

          {/* App Download Badges */}
          <div className="flex flex-wrap gap-3 sm:gap-4 justify-center mt-8 sm:mt-10">
            <a href="/downloads/naploo-customer.apk" className="flex items-center gap-2 sm:gap-3 px-4 sm:px-5 py-2.5 sm:py-3 bg-gradient-to-r from-primary-500/20 to-teal-500/20 backdrop-blur-xl border border-primary-500/30 rounded-lg sm:rounded-xl hover:from-primary-500/30 hover:to-teal-500/30 transition-all">
              <Download className="w-5 h-5 sm:w-6 sm:h-6 text-white/80 shrink-0" />
              <div className="text-left">
                <p className="text-[10px] sm:text-xs text-white/50">Download APK</p>
                <p className="text-xs sm:text-sm font-semibold text-white">Customer App</p>
              </div>
            </a>
            <a href="/downloads/naploo-partner.apk" className="flex items-center gap-2 sm:gap-3 px-4 sm:px-5 py-2.5 sm:py-3 bg-gradient-to-r from-teal-500/20 to-primary-500/20 backdrop-blur-xl border border-teal-500/30 rounded-lg sm:rounded-xl hover:from-teal-500/30 hover:to-primary-500/30 transition-all">
              <Download className="w-5 h-5 sm:w-6 sm:h-6 text-white/80 shrink-0" />
              <div className="text-left">
                <p className="text-[10px] sm:text-xs text-white/50">Download APK</p>
                <p className="text-xs sm:text-sm font-semibold text-white">Partner App</p>
              </div>
            </a>
          </div>
          <p className="text-xs text-white/25 mt-3">Coming soon on App Store & Google Play</p>
        </div>
      </section>

    </main>
  );
}
