'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useSearchParams } from 'next/navigation';
import { ArrowRight, BedDouble, Filter, MapPin, Star, X, Loader2, Zap, Shield } from 'lucide-react';
import SearchBar from '@/components/search/SearchBar';
import { type StayMode } from '@/data/search';
import type { Property } from '@/components/pods/PropertyCard';
import { searchHotels, prefetchHotel } from '@/lib/naploo';
import { cn } from '@/lib/utils';
import { podSubtotal } from '@/lib/podPricing';
import { PageHero, PortalCta } from '@/components/portal/PortalChrome';
import s from './search.module.css';

const SORT_TABS = [
  ['recommended', 'Popular'],
  ['price-asc', 'Price: Low to High'],
  ['price-desc', 'Price: High to Low'],
  ['rating', 'Top Rated'],
] as const;

function ratingLabel(r: number): string {
  if (r >= 4.5) return 'Excellent';
  if (r >= 4.0) return 'Very Good';
  if (r >= 3.5) return 'Good';
  if (r >= 3.0) return 'Pleasant';
  return 'Rated';
}

type StayKind = '' | 'pods' | 'both';
const STAY_KINDS: readonly (readonly [StayKind, string])[] = [
  ['', 'All stays'],
  ['pods', 'Sleep pods'],
  ['both', 'Pods + private rooms'],
];

const AMENITY_CHOICES = ['WiFi', 'AC', 'Parking', 'Restaurant', 'Pool', 'Breakfast', 'Lake View', 'Gym'];

export default function SearchPageClient() {
  const sp = useSearchParams();
  const mode: StayMode = (sp.get('mode') as StayMode) || 'pods';
  const location = sp.get('location') || '';
  const checkIn = sp.get('checkIn') || '';
  const checkOut = sp.get('checkOut') || '';
  const startTime = sp.get('startTime') || '';
  const duration = Number(sp.get('duration') || 3);
  const guests = Number(sp.get('guests') || 1);
  const rooms = Number(sp.get('rooms') || 1);
  const type = (sp.get('type') as 'hotel' | 'homestay' | '') || '';

  const [minPrice, setMinPrice] = useState(0);
  const [maxPrice, setMaxPrice] = useState(mode === 'rooms' ? 10000 : 1000);
  const [amenities, setAmenities] = useState<string[]>([]);
  const propType = type;
  const [stayKind, setStayKind] = useState<StayKind>('');
  const [sortBy, setSortBy] = useState<'recommended' | 'price-asc' | 'price-desc' | 'rating'>('recommended');
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [allResults, setAllResults] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);

  const filterSheet = useRef<HTMLDivElement>(null);
  useEffect(() => { setMinPrice(0); setMaxPrice(mode === 'rooms' ? 10000 : 1000); setStayKind(''); }, [mode]);
  useEffect(() => {
    if (!filtersOpen) return;
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const sheet = filterSheet.current;
    sheet?.querySelector<HTMLElement>('button')?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFiltersOpen(false);
      if (e.key !== 'Tab' || !sheet) return;
      const controls = Array.from(sheet.querySelectorAll<HTMLElement>('button, input, select, a[href]')).filter(el => !el.hasAttribute('disabled'));
      const first = controls[0], last = controls[controls.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus(); }
      if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = overflow; document.removeEventListener('keydown', onKey); previous?.focus(); };
  }, [filtersOpen]);

  // The stay being searched, same arithmetic as the property page, so counts agree with what it shows
  const stay = (() => {
    if (mode === 'pods') {
      if (!checkIn || !startTime) return null;
      const a = new Date(`${checkIn}T${startTime}:00`);
      return isNaN(a.getTime()) ? null : { from: a.toISOString(), to: new Date(a.getTime() + duration * 3600000).toISOString() };
    }
    if (!checkIn || !checkOut) return null;
    const a = new Date(`${checkIn}T14:00:00`);
    const b = new Date(`${checkOut}T11:00:00`);
    return isNaN(a.getTime()) || isNaN(b.getTime()) || !(a < b) ? null : { from: a.toISOString(), to: b.toISOString() };
  })();
  const windowFrom = stay?.from;
  const windowTo = stay?.to;

  // Fetch from the live API whenever the server-side params change
  useEffect(() => {
    let active = true;
    setLoading(true);
    searchHotels({ location, mode, type: propType, sortBy, from: windowFrom, to: windowTo })
      .then((list) => {
        if (active) {
          setAllResults(list);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) {
          setAllResults([]);
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [location, mode, propType, sortBy, windowFrom, windowTo]);

  // Client-side price + amenity filtering and sort (mode-aware)
  const results = useMemo(() => {
    const priceKey = (p: Property) => (mode === 'rooms' ? p.roomStartPrice : p.podStartPrice);
    let r = allResults.filter((p) => {
      const price = priceKey(p);
      return price >= minPrice && (maxPrice <= 0 || price <= maxPrice);
    });
    if (stayKind === 'pods') r = r.filter((p) => p.roomsCount === 0);
    if (stayKind === 'both') r = r.filter((p) => p.podsCount > 0 && p.roomsCount > 0);
    if (amenities.length) {
      const wants = amenities.map((a) => a.toLowerCase());
      r = r.filter((p) => {
        const have = p.amenities.map((a) => a.toLowerCase());
        return wants.every((w) => have.some((h) => h.includes(w)));
      });
    }
    const sorted = r.slice();
    switch (sortBy) {
      case 'price-asc':
        sorted.sort((a, b) => priceKey(a) - priceKey(b));
        break;
      case 'price-desc':
        sorted.sort((a, b) => priceKey(b) - priceKey(a));
        break;
      case 'rating':
        sorted.sort((a, b) => b.rating - a.rating);
        break;
      default:
        sorted.sort((a, b) => {
          const score = (x: Property) => x.rating * Math.log10(x.reviews + 10);
          return score(b) - score(a);
        });
    }
    // Properties with nothing free for the searched stay go to the bottom (order otherwise unchanged)
    const free = (p: Property) => (mode === 'rooms' ? p.roomsFree : p.podsFree);
    return [...sorted.filter((p) => free(p) !== 0), ...sorted.filter((p) => free(p) === 0)];
  }, [allResults, mode, minPrice, maxPrice, amenities, stayKind, sortBy]);

  const nights =
    mode === 'rooms' && checkIn && checkOut
      ? Math.max(1, Math.round((new Date(checkOut).getTime() - new Date(checkIn).getTime()) / 86400000))
      : 1;

  function toggleAmenity(a: string) {
    setAmenities((curr) => (curr.includes(a) ? curr.filter((x) => x !== a) : [...curr, a]));
  }

  function clearFilters() {
    setMinPrice(0);
    setMaxPrice(mode === 'rooms' ? 10000 : 1000);
    setAmenities([]);
    setStayKind('');
  }

  function buildPropertyHref(propertyId: string) {
    const q = new URLSearchParams();
    q.set('mode', mode);
    if (checkIn) q.set('checkIn', checkIn);
    if (mode === 'rooms' && checkOut) q.set('checkOut', checkOut);
    if (mode === 'pods') {
      if (startTime) q.set('startTime', startTime);
      q.set('duration', String(duration));
    }
    q.set('guests', String(guests));
    if (mode === 'rooms') q.set('rooms', String(rooms));
    return `/property/${propertyId}?${q.toString()}`;
  }

  // Warm the first few listings so opening one is instant
  useEffect(() => { results.slice(0, 6).forEach((p) => prefetchHotel(p.id)); }, [results]);

  const heroSubtitle =
    mode === 'pods'
      ? `Hourly pod stays, ${duration} hr, ${guests} guest${guests > 1 ? 's' : ''}`
      : `${nights} night${nights > 1 ? 's' : ''}, ${guests} guest${guests > 1 ? 's' : ''}, ${rooms} room${rooms > 1 ? 's' : ''}`;

  const panel = (
    <FilterPanel
      mode={mode}
      minPrice={minPrice}
      maxPrice={maxPrice}
      setMinPrice={setMinPrice}
      setMaxPrice={setMaxPrice}
      amenities={amenities}
      toggleAmenity={toggleAmenity}
      stayKind={stayKind}
      setStayKind={setStayKind}
      onClear={clearFilters}
    />
  );

  return (
    <div className={s.page}>
      <PageHero
        title="Find your pod stay"
        subtitle="Sleep pods and pods with private rooms, booked by the hour or overnight."
      >
        <div className={s.searchSlot} id="edit-search">
          <SearchBar variant="compact" />
        </div>
      </PageHero>

      <div className={s.searchDock}>
        <div><strong>{location || 'Explore all destinations'}</strong><span>{heroSubtitle}</span></div>
        <a href="#edit-search">Edit search</a>
        <button type="button" className={s.filterToggle} onClick={() => setFiltersOpen(true)}><Filter size={16}/> Filters{amenities.length ? ` (${amenities.length})` : ''}</button>
      </div>
      <div className={s.layout}>
        <aside className={s.sidebar} aria-label="Filters">
          {panel}
        </aside>

        <section aria-live="polite">
          <div className={s.head}>
            <div>
              <h2>
                {loading ? 'Searching…' : `${results.length} ${results.length === 1 ? 'stay' : 'stays'}`}
                {location ? ` in ${location}` : ''}
              </h2>
              <p>{heroSubtitle}</p>
            </div>
            <div className={s.sortWrap}>
              <button type="button" className={s.filterToggle} onClick={() => setFiltersOpen(true)}>
                <Filter size={16} /> Filters
              </button>
              <label htmlFor="sort-by">Sort by</label>
              <select id="sort-by" value={sortBy} onChange={(e) => setSortBy(e.target.value as typeof sortBy)}>
                {SORT_TABS.map(([val, label]) => (
                  <option key={val} value={val}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className={s.pills} role="group" aria-label="Stay type">
            {STAY_KINDS.map(([val, label]) => (
              <button
                key={val || 'all'}
                type="button"
                aria-pressed={stayKind === val}
                className={cn(s.pill, stayKind === val && s.pillOn)}
                onClick={() => setStayKind(val)}
              >
                {label}
              </button>
            ))}
          </div>

          <div className={s.list}>
            {loading && (
              <div className={`${s.empty} ${s.spin}`}>
                <Loader2 size={26} />
                Finding the best stays for you…
              </div>
            )}
            {!loading && results.length === 0 && (
              <div className={s.empty}>
                <strong>No stays match your filters</strong>
                Try widening your price range or removing filters.
                <button type="button" className={s.clear} onClick={clearFilters}>Clear filters</button>
                {location && <Link className={s.clear} href="/search?mode=pods">Explore all destinations</Link>}
              </div>
            )}
            {!loading &&
              results.map((p) => {
                const price = mode === 'rooms' ? p.roomStartPrice : p.podStartPrice;
                const totalEstimate = mode === 'rooms' ? price * nights : podSubtotal(price, duration);
                const total = mode === 'pods' ? p.podsCount : p.roomsCount;
                const free = mode === 'pods' ? p.podsFree : p.roomsFree;
                const avail = free ?? total;
                const unit = mode === 'pods' ? 'pods' : 'rooms';
                const withRooms = p.podsCount > 0 && p.roomsCount > 0;
                return (
                  <Link key={p.id} href={buildPropertyHref(p.id)} className={s.card} onPointerEnter={() => prefetchHotel(p.id)} onTouchStart={() => prefetchHotel(p.id)}>
                    <div className={s.photo}>
                      <Image
                        src={p.images[0] || '/images/naploo-lobby.webp'}
                        alt={p.name}
                        fill
                        sizes="(max-width: 900px) 100vw, 280px"
                        style={{ objectFit: 'cover' }}
                      />
                      <span className={s.badge}>{withRooms ? 'Pods + private rooms' : 'Sleep pod'}</span>
                    </div>
                    <div className={s.body}>
                      <div className={s.titleRow}>
                        <div style={{ minWidth: 0 }}>
                          <h3>{p.name}</h3>
                          <div className={s.loc}>
                            <MapPin size={14} /> <span>{p.address || p.city}</span>
                          </div>
                        </div>
                        {p.reviews > 0 && (
                          <div className={s.rating}>
                            <Star size={15} /> {p.rating}
                            <span>({p.reviews.toLocaleString('en-IN')} reviews, {ratingLabel(p.rating)})</span>
                          </div>
                        )}
                      </div>
                      <p className={s.desc}>{p.description}</p>
                      {mode === 'pods' && (p.podTypeRates?.length || 0) > 1 && (
                        <div className={s.typeRates} aria-label="Rate by pod type">
                          {p.podTypeRates!.map((r) => (
                            <span key={r.type}>{r.type === 'king' ? 'King' : r.type === 'double' ? 'Double' : 'Single'} <b>₹{r.from}</b></span>
                          ))}
                        </div>
                      )}
                      <div className={`${s.tags} ${mode === 'pods' && (p.podTypeRates?.length || 0) > 1 ? s.tagsAlt : ''}`}>
                        {p.amenities.slice(0, 5).map((a) => (
                          <span key={a} className={s.tag}>
                            {a}
                          </span>
                        ))}
                      </div>
                      <div className={s.foot}>
                        <span className={cn(s.avail, avail === 0 && s.none)}>
                          {free === undefined ? `${total} ${unit}` : free === 0 ? 'Sold out for your dates' : `${free} of ${total} ${unit} free for your stay`}
                        </span>
                        <div className={s.priceBox}>
                          <div className={s.price}>
                            <div>From</div>
                            <strong>₹{price.toLocaleString('en-IN')}</strong>
                            <small>{mode === 'pods' ? '/ hour' : '/ night'}</small>
                            <div>About ₹{totalEstimate.toLocaleString('en-IN')} total, plus GST</div>
                          </div>
                          <span className={s.view}>
                            View stay <ArrowRight size={16} />
                          </span>
                        </div>
                      </div>
                    </div>
                  </Link>
                );
              })}
          </div>
        </section>
      </div>

      <section className={s.trust} aria-label="Why Naploo">
        <div>
          <div>
            <BedDouble size={26} />
            <h3>Pods and private rooms</h3>
            <p>A curated marketplace for sleep pods and pods with private rooms.</p>
          </div>
          <div>
            <Zap size={26} />
            <h3>Hourly or overnight</h3>
            <p>Book from one hour to a full night, with flexibility.</p>
          </div>
          <div>
            <Shield size={26} />
            <h3>Verified and safe stays</h3>
            <p>Trusted properties and secure bookings.</p>
          </div>
          <div>
            <MapPin size={26} />
            <h3>Top locations</h3>
            <p>Airports, transit hubs and city centres.</p>
          </div>
        </div>
      </section>

      <PortalCta />

      <div ref={filterSheet} className={cn(s.sheet, filtersOpen && s.sheetOpen)} role="dialog" aria-modal="true" aria-label="Filters">
        <div className={s.scrim} onClick={() => setFiltersOpen(false)} />
        <div className={s.sheetBody}>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button type="button" className={s.sheetClose} onClick={() => setFiltersOpen(false)} aria-label="Close filters">
              <X size={22} />
            </button>
          </div>
          <div className={s.sidebar}>{panel}</div>
          <button type="button" className={s.apply} onClick={() => setFiltersOpen(false)}>
            Show {results.length} stays
          </button>
        </div>
      </div>
    </div>
  );
}

function FilterPanel({
  mode,
  minPrice,
  maxPrice,
  setMinPrice,
  setMaxPrice,
  amenities,
  toggleAmenity,
  stayKind,
  setStayKind,
  onClear,
}: {
  mode: StayMode;
  minPrice: number;
  maxPrice: number;
  setMinPrice: (v: number) => void;
  setMaxPrice: (v: number) => void;
  amenities: string[];
  toggleAmenity: (a: string) => void;
  stayKind: StayKind;
  setStayKind: (v: StayKind) => void;
  onClear: () => void;
}) {
  const groupName = useId();
  const maxAllowed = mode === 'rooms' ? 10000 : 1000;
  return (
    <div>
      <div className={s.sideHead}>
        <h2>Filters</h2>
        <button type="button" className={s.clear} onClick={onClear}>
          Clear all
        </button>
      </div>

      <div className={s.group} style={{ borderTop: 0, paddingTop: 0 }}>
        <h3>Stay type</h3>
        {STAY_KINDS.map(([val, label]) => (
          <label key={val || 'all'} className={s.radio}>
            <input type="radio" name={`stay-kind-${groupName}`} checked={stayKind === val} onChange={() => setStayKind(val)} />
            {label}
          </label>
        ))}
      </div>

      <div className={s.group}>
        <h3>Price {mode === 'pods' ? 'per hour' : 'per night'}</h3>
        <div className={s.priceRow}>
          <input
            type="number"
            value={minPrice}
            min={0}
            max={maxPrice}
            onChange={(e) => setMinPrice(Number(e.target.value || 0))}
            aria-label="Minimum price"
          />
          <span>to</span>
          <input
            type="number"
            value={maxPrice}
            min={minPrice}
            max={maxAllowed}
            onChange={(e) => setMaxPrice(Number(e.target.value || 0))}
            aria-label="Maximum price"
          />
        </div>
        <input
          type="range"
          className={s.range}
          min={0}
          max={maxAllowed}
          step={mode === 'pods' ? 25 : 250}
          value={maxPrice}
          onChange={(e) => setMaxPrice(Number(e.target.value))}
          aria-label="Max price slider"
        />
      </div>

      <div className={s.group}>
        <h3>Amenities</h3>
        {AMENITY_CHOICES.map((a) => (
          <label key={a} className={s.check}>
            <input type="checkbox" checked={amenities.includes(a)} onChange={() => toggleAmenity(a)} />
            {a}
          </label>
        ))}
      </div>
    </div>
  );
}
