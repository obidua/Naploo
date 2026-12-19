'use client';

import { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  MapPin,
  Star,
  Wifi,
  Wind,
  Coffee,
  ParkingCircle,
  Tv,
  ShieldCheck,
  Clock,
  Calendar,
  Users,
  Bed,
  ChevronRight,
  Loader2,
  Zap,
  CheckCircle2,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { getHotel, getHotelReviews, type GuestReview } from '@/lib/naploo';
import { api } from '@/lib/api';
import type { Room } from '@/data/rooms';
import type { Pod } from '@/components/pods/PodCard';
import type { Property } from '@/components/pods/PropertyCard';
import type { StayMode } from '@/data/search';
import { PortalCta } from '@/components/portal/PortalChrome';
import { podSubtotal } from '@/lib/podPricing';
import HallSeatMap, { type HallSeat } from '@/components/pods/HallSeatMap';
import { seatCapacity } from '@/lib/hallCatalog';
import s from './property.module.css';
import SectionNav from '@/components/portal/SectionNav';

const amenityIcon: Record<string, React.ComponentType<{ className?: string }>> = {
  WiFi: Wifi,
  AC: Wind,
  Restaurant: Coffee,
  Parking: ParkingCircle,
  TV: Tv,
  'Room Service': Coffee,
};

export default function PropertyPageClient({ propertyId }: { propertyId: string }) {
  const router = useRouter();
  const sp = useSearchParams();
  const mode: StayMode = (sp.get('mode') as StayMode) || 'pods';
  // today in the guest's own time zone (toISOString would give the UTC date)
  const localISO = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const nextHour = () => { const d = new Date(Date.now() + 3600000); d.setMinutes(0, 0, 0); return d; };
  const checkInParam = sp.get('checkIn') || (nextHour().getDate() === new Date().getDate() ? localISO(new Date()) : localISO(nextHour()));
  const checkOutParam =
    sp.get('checkOut') || new Date(new Date().getTime() + 86400000).toISOString().slice(0, 10);
  const startTimeParam = sp.get('startTime') || (() => { const d = nextHour(); const t = `${String(d.getHours()).padStart(2, '0')}:00`; return localISO(d) === checkInParam ? t : '14:00'; })();
  const durationParam = Number(sp.get('duration') || 3);
  const guestsParam = Number(sp.get('guests') || 1);
  const roomsParam = Number(sp.get('rooms') || 1);

  const [property, setProperty] = useState<Property | null>(null);
  const [pods, setPods] = useState<Pod[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);

  const [activeTab, setActiveTab] = useState<'rooms' | 'pods'>(mode === 'rooms' ? 'rooms' : 'pods');
  const [activeImage, setActiveImage] = useState(0);
  const [duration, setDuration] = useState<number>(durationParam);
  const [startTime, setStartTime] = useState<string>(startTimeParam);
  const [checkIn, setCheckIn] = useState<string>(checkInParam);
  const [checkOut, setCheckOut] = useState<string>(checkOutParam);
  const [guests, setGuests] = useState<number>(guestsParam);
  const [numRooms, setNumRooms] = useState<number>(roomsParam);
  const [bookingVisible, setBookingVisible] = useState(false);
  // Units already taken for the chosen slot (the static "available" flag does not know about bookings)
  const [slotBusy, setSlotBusy] = useState<Set<string>>(new Set());
  // Hall seat-map selection (several pods can be booked together)
  const [seatSel, setSeatSel] = useState<HallSeat[]>([]);
  // guests must fit the pods picked: at least one per pod, at most their combined capacity
  const seatCap = seatSel.reduce((a, x) => a + seatCapacity(x), 0);
  useEffect(() => {
    if (seatSel.length) setGuests((g) => Math.min(Math.max(g, seatSel.length), seatCap));
  }, [seatSel.length, seatCap]);
  const [hallCount, setHallCount] = useState<number | null>(null);
  useEffect(() => {
    let live = true;
    const ids = [...pods.map((p) => ({ kind: 'pod' as const, id: p.id })), ...rooms.map((r) => ({ kind: 'room' as const, id: r.id }))];
    if (!ids.length) return;
    const podIn = new Date(`${checkIn}T${startTime}:00`);
    const podOut = new Date(podIn.getTime() + duration * 3600000);
    const roomIn = new Date(`${checkIn}T14:00:00`);
    const roomOut = new Date(`${checkOut}T11:00:00`);
    Promise.all(
      ids.map(async (u) => {
        const [a, b] = u.kind === 'pod' ? [podIn, podOut] : [roomIn, roomOut];
        if (isNaN(a.getTime()) || isNaN(b.getTime()) || !(a < b)) return null;
        const q = u.kind === 'pod'
          ? `/api/v1/availability/pod?podId=${u.id}&checkIn=${encodeURIComponent(a.toISOString())}&checkOut=${encodeURIComponent(b.toISOString())}`
          : `/api/v1/availability/room?roomId=${u.id}&checkIn=${encodeURIComponent(a.toISOString())}&checkOut=${encodeURIComponent(b.toISOString())}`;
        const r = await api.get<{ available: boolean }>(q);
        return r.data && r.data.available === false ? u.id : null;
      })
    ).then((busy) => {
      if (live) setSlotBusy(new Set(busy.filter(Boolean) as string[]));
    });
    return () => { live = false; };
  }, [pods, rooms, checkIn, checkOut, startTime, duration]);
  useEffect(() => {
    if (!property) return;
    const panel = document.getElementById('booking-panel');
    if (!panel) return;
    const observer = new IntersectionObserver(([entry]) => setBookingVisible(entry.isIntersecting), {rootMargin:'-120px 0px -150px 0px',threshold:0});
    observer.observe(panel);
    return () => observer.disconnect();
  }, [property]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    getHotel(propertyId)
      .then((data) => {
        if (!active) return;
        if (data) {
          setProperty(data.property);
          setRooms(data.rooms);
          setPods(data.pods);
          // default tab to whichever inventory exists
          if (mode === 'rooms' && data.rooms.length === 0 && data.pods.length > 0) setActiveTab('pods');
          if (mode === 'pods' && data.pods.length === 0 && data.rooms.length > 0) setActiveTab('rooms');
        }
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [propertyId, mode]);

  const nights = useMemo(() => {
    const diff = (new Date(checkOut).getTime() - new Date(checkIn).getTime()) / 86400000;
    return Math.max(1, Math.round(diff));
  }, [checkIn, checkOut]);

  function bookSeats() {
    if (!property || seatSel.length === 0 || startPast) return;
    const q = new URLSearchParams({
      kind: 'pod',
      propertyId: property.id,
      itemId: seatSel[0].id,
      seats: seatSel.map((x) => x.id).join(','),
      seatLabels: seatSel.map((x) => x.label).join(','),
      seatRates: seatSel.map((x) => x.hourlyRate).join(','),
      seatCaps: seatSel.map((x) => seatCapacity(x)).join(','),
      seatTypes: seatSel.map((x) => x.podType).join(','),
      startDate: checkIn,
      startTime,
      duration: String(duration),
      guests: String(guests),
    });
    router.push(`/booking/checkout?${q.toString()}`);
  }
  const seatWindow = useMemo(() => {
    const a = new Date(`${checkIn}T${startTime}:00`);
    return { cin: a.toISOString(), cout: new Date(a.getTime() + duration * 3600000).toISOString() };
  }, [checkIn, startTime, duration]);

  const startPast = activeTab === 'pods' && new Date(`${checkIn}T${startTime}:00`).getTime() < Date.now() - 5 * 60000;

  function bookPod(pod: Pod) {
    if (!property || startPast) return;
    const q = new URLSearchParams({
      kind: 'pod',
      propertyId: property.id,
      itemId: pod.id,
      startDate: checkIn,
      startTime,
      duration: String(duration),
      guests: String(guests),
    });
    router.push(`/booking/checkout?${q.toString()}`);
  }

  function bookRoom(room: Room) {
    if (!property) return;
    const q = new URLSearchParams({
      kind: 'room',
      propertyId: property.id,
      itemId: room.id,
      checkIn,
      checkOut,
      guests: String(guests),
      rooms: String(numRooms),
    });
    router.push(`/booking/checkout?${q.toString()}`);
  }

  const podPriceForDuration = (basePerHour: number) => {
    return podSubtotal(basePerHour, duration);
  };
  const seatTotal = seatSel.reduce((a, x) => a + podPriceForDuration(x.hourlyRate), 0);

  if (loading) {
    return (
      <div className={s.page}>
        <div className={s.state}>
          <Loader2 size={28} className={s.spin} />
          Loading property…
        </div>
      </div>
    );
  }

  if (!property) {
    return (
      <div className={s.page}>
        <div className={s.state}>
          <p>Property not found.</p>
          <Link href="/search">Back to search</Link>
        </div>
      </div>
    );
  }

  const heroImage = (i: number) => property.images[i] || property.images[0] || '/images/naploo-lobby.webp';
  const podFrom = pods[0]?.price ?? property.podStartPrice;
  const roomFrom = rooms[0]?.pricePerNight ?? property.roomStartPrice;
  const amenities = property.amenities.length ? property.amenities : Array.from(new Set(pods.flatMap(p => p.amenities)));
  const kindLabel = pods.length > 0 && rooms.length > 0 ? 'Pods + private rooms' : 'Sleep pod';
  const today = localISO(new Date());
  const sectionLinks = [{id:'property-overview',label:'Overview'},{id:'property-options',label:'Stay options'},{id:'property-units',label:'Pods & rooms'},{id:'property-amenities',label:'Amenities'},{id:'property-policies',label:'House rules'}];
  const tabs = (['pods', 'rooms'] as const).filter((t) => (t === 'rooms' ? rooms.length > 0 : pods.length > 0));

  return (
    <div className={s.page}>
      <div className={s.wrap}>
        <nav className={s.crumbs} aria-label="Breadcrumb">
          <Link href="/">Home</Link>
          <ChevronRight size={13} />
          <Link href="/search">Stays</Link>
          <ChevronRight size={13} />
          <span className="cur" style={{ color: '#17301f', fontWeight: 700 }}>{property.name}</span>
        </nav>

        <div className={cn(s.gallery, property.images.length === 1 && s.gallerySingle, property.images.length > 1 && property.images.length < 4 && s.galleryCompact)}>
          <div className={s.galMain}>
            <Image src={heroImage(activeImage)} alt={property.name} fill priority sizes="(max-width: 900px) 100vw, 60vw" style={{ objectFit: 'cover' }} />
          </div>
          {property.images.slice(1, 5).map((img, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setActiveImage(i + 1)}
              className={cn(s.thumb, activeImage === i + 1 && s.thumbOn)}
              aria-label={`View image ${i + 2}`}
            >
              <Image src={img} alt={`${property.name} ${i + 2}`} fill sizes="25vw" style={{ objectFit: 'cover' }} />
            </button>
          ))}
        </div>

        <SectionNav links={sectionLinks} />
        <div className={s.layout}>
          <div className={s.main}>
            <section style={{ marginTop: 0 }}>
              <h1 className={s.title}>{property.name}</h1>
              <div className={s.meta}>
                {property.reviews > 0 && (
                  <span>
                    <Star size={16} className={s.star} /> <strong>{property.rating}</strong> ({property.reviews.toLocaleString('en-IN')} reviews)
                  </span>
                )}
                <span>
                  <MapPin size={16} /> {property.address}
                </span>
              </div>
              <div className={s.tags}>
                <span className={s.tag}>
                  <Bed size={15} /> {kindLabel}
                </span>
                {property.amenities.slice(0, 4).map((a) => (
                  <span key={a} className={s.tag}>
                    {a}
                  </span>
                ))}
              </div>
            </section>

            <section>
              <h2 id="property-overview" className={s.h2}>Overview</h2>
              <p className={s.text}>{property.description}</p>
            </section>

            <section>
              <h2 id="property-options" className={s.h2}>Available stay options</h2>
              <div className={s.options}>
                {pods.length > 0 && (
                  <button type="button" className={cn(s.option, activeTab === 'pods' && s.optionOn)} onClick={() => setActiveTab('pods')}>
                    <span className={s.optionImg}>
                      <Image src={pods[0].image || heroImage(1)} alt="" fill sizes="96px" style={{ objectFit: 'cover' }} />
                    </span>
                    <span>
                      <h3>Sleep pods</h3>
                      <p>Private, space-efficient pods booked by the hour. {pods.length} {pods.length === 1 ? 'type' : 'types'} available.</p>
                      <strong>From ₹{podFrom.toLocaleString('en-IN')} per hour</strong>
                    </span>
                  </button>
                )}
                {rooms.length > 0 && (
                  <button type="button" className={cn(s.option, activeTab === 'rooms' && s.optionOn)} onClick={() => setActiveTab('rooms')}>
                    <span className={s.optionImg}>
                      <Image src={rooms[0].image || heroImage(2)} alt="" fill sizes="96px" style={{ objectFit: 'cover' }} />
                    </span>
                    <span>
                      <h3>Private rooms</h3>
                      <p>Rest overnight with more space and privacy. {rooms.length} {rooms.length === 1 ? 'type' : 'types'} available.</p>
                      <strong>From ₹{roomFrom.toLocaleString('en-IN')} per night</strong>
                    </span>
                  </button>
                )}
              </div>
            </section>

            <section>
              <h2 id="property-units" className={s.h2}>Pods and rooms at this property</h2>
              <div className={s.tabs} role="tablist" aria-label="Accommodation type">
                {tabs.map((t) => (
                  <button
                    key={t}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === t}
                    onClick={() => setActiveTab(t)}
                    className={cn(s.tab, activeTab === t && s.tabOn)}
                  >
                    {t === 'rooms' ? `Private rooms (${rooms.length})` : `Sleep pods (${pods.length})`}
                  </button>
                ))}
              </div>

              <div className={s.items}>
                {activeTab === 'pods' && pods.length > 0 && (
                  <>
                    <HallSeatMap
                      hotelId={property.id}
                      checkInISO={seatWindow.cin}
                      checkOutISO={seatWindow.cout}
                      selectedIds={seatSel.map((x) => x.id)}
                      onChange={setSeatSel}
                      onLoaded={(n) => setHallCount(n)}
                    />
                    {seatSel.length > 0 && (
                      <div className={s.item} style={{ gridTemplateColumns: '1fr auto', alignItems: 'center', padding: '14px 18px', position: 'sticky', bottom: 12, zIndex: 5 }}>
                        <div>
                          <strong>{seatSel.length === 1 ? `Pod ${seatSel[0].label}` : `${seatSel.length} pods: ${seatSel.map((x) => x.label).join(', ')}`}</strong>
                          <p className={s.sub}>{duration} hr from {startTime}, ₹{seatTotal.toLocaleString('en-IN')} before taxes</p>
                        </div>
                        <button type="button" className={s.btn} onClick={bookSeats}>{seatSel.length > 1 ? `Book ${seatSel.length} pods` : 'Book pod'}</button>
                      </div>
                    )}
                    <p className={s.note}>
                      Showing prices for <strong>{duration} hr</strong> starting at <strong>{startTime}</strong>.
                    </p>
                    {pods.map((pod) => {
                      const total = podPriceForDuration(pod.price);
                      return (
                        <article key={pod.id} className={s.item}>
                          <div className={s.itemImg}>
                            <Image src={pod.image} alt={pod.name} fill sizes="(max-width: 900px) 100vw, 220px" style={{ objectFit: 'cover' }} />
                          </div>
                          <div className={s.itemBody}>
                            <div className={s.itemTop}>
                              <div>
                                <h3>{pod.name}</h3>
                                {pod.series && pod.series.trim().length > 1 && <p className={s.sub}>{pod.series}</p>}
                              </div>
                              <div className={s.priceCol}>
                                <strong>₹{total.toLocaleString('en-IN')}</strong>
                                <span>
                                  {duration} hr stay · ₹{pod.price} for the first hour
                                </span>
                              </div>
                            </div>
                            <div className={s.chips}>
                              {pod.amenities.map((a) => (
                                <span key={a} className={s.chip}>
                                  {a}
                                </span>
                              ))}
                            </div>
                            <div className={s.perks}>
                              <span><CheckCircle2 size={14} /> Instant confirmation</span>
                              <span><CheckCircle2 size={14} /> Pay at property</span>
                            </div>
                            <div className={s.itemFoot}>
                              <span className={s.rate}>
                                {pod.reviews > 0 ? <><Star size={14} className={s.star} /> {pod.rating} ({pod.reviews})</> : <span>New</span>}
                              </span>
                              <button type="button" className={s.btn} onClick={() => bookPod(pod)} disabled={!pod.available || slotBusy.has(pod.id)}>
                                {!pod.available ? 'Occupied' : slotBusy.has(pod.id) ? 'Booked for this time' : 'Book pod'}
                              </button>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </>
                )}

                {activeTab === 'rooms' && rooms.length > 0 && (
                  <>
                    <p className={s.note}>
                      Showing prices for <strong>{nights} night{nights > 1 ? 's' : ''}</strong>, {guests} guest{guests > 1 ? 's' : ''}, {numRooms} room{numRooms > 1 ? 's' : ''}.
                    </p>
                    {rooms.map((room) => (
                      <article key={room.id} className={s.item}>
                        <div className={s.itemImg}>
                          <Image src={room.image} alt={room.name} fill sizes="(max-width: 900px) 100vw, 220px" style={{ objectFit: 'cover' }} />
                        </div>
                        <div className={s.itemBody}>
                          <div className={s.itemTop}>
                            <div>
                              <h3>{room.name}</h3>
                              <p className={s.sub}>
                                {room.bedConfig} · {room.sizeSqFt} sq ft · Up to {room.capacity.adults + room.capacity.children} guests
                              </p>
                            </div>
                            <div className={s.priceCol}>
                              {room.originalPrice && <s>₹{room.originalPrice.toLocaleString('en-IN')}</s>}
                              <strong>₹{room.pricePerNight.toLocaleString('en-IN')}</strong>
                              <span>per night</span>
                            </div>
                          </div>
                          <div className={s.chips}>
                            {room.amenities.map((a) => (
                              <span key={a} className={s.chip}>
                                {a}
                              </span>
                            ))}
                          </div>
                          <div className={s.itemFoot}>
                            <div className={s.perks}>
                              {room.refundable && <span><CheckCircle2 size={14} /> Free cancellation</span>}
                              {room.breakfast && <span><CheckCircle2 size={14} /> Breakfast included</span>}
                            </div>
                            <button type="button" className={s.btn} onClick={() => bookRoom(room)} disabled={room.available === 0 || slotBusy.has(room.id)}>
                              {room.available > 0 && !slotBusy.has(room.id) ? 'Reserve' : 'Sold out for these dates'}
                            </button>
                          </div>
                        </div>
                      </article>
                    ))}
                  </>
                )}
              </div>
            </section>

            <section>
              <h2 id="property-amenities" className={s.h2}>Amenities</h2>
              <div className={s.amen}>
                {amenities.map((a) => {
                  const Icon = amenityIcon[a] || ShieldCheck;
                  return (
                    <div key={a}>
                      <Icon className="w-5 h-5" />
                      <span>{a}</span>
                    </div>
                  );
                })}
              </div>
            </section>

            <GuestReviews hotelId={String(property?.id || '')} />

            <section>
              <h2 id="property-policies" className={s.h2}>Stay policies</h2>
              <div className={s.rules}>
                <ul>
                  <li><CheckCircle2 size={16} /> Check the cancellation terms for your selected stay before completing payment.</li>
                  <li><CheckCircle2 size={16} /> Valid government ID is required at check-in.</li>
                  <li><CheckCircle2 size={16} /> Pod stays use OTP-based smart locks. Share the OTP only with your group.</li>
                  <li><CheckCircle2 size={16} /> Smoking is not permitted inside pods. Pets are not allowed inside pods; ask the property about pets in its other areas.</li>
                </ul>
              </div>
            </section>
          </div>

          <aside className={s.side} id="booking-panel" aria-label="Booking">
            <div className={s.book}>
              <div className={s.bookHead}>
                <h2>Book your stay</h2>
              </div>
              <div className={s.bookBody}>
                <div className={s.seg} style={pods.length > 0 && rooms.length > 0 ? undefined : { display: 'none' }}>
                  {pods.length > 0 && (
                    <button type="button" className={cn(activeTab === 'pods' && s.segOn)} onClick={() => setActiveTab('pods')}>
                      <Clock size={16} /> Pods
                    </button>
                  )}
                  {rooms.length > 0 && (
                    <button type="button" className={cn(activeTab === 'rooms' && s.segOn)} onClick={() => setActiveTab('rooms')}>
                      <Bed size={16} /> Rooms
                    </button>
                  )}
                </div>

                {activeTab === 'rooms' ? (
                  <>
                    <div className={s.two}>
                      <Field label="Check-in" icon={<Calendar size={16} />}>
                        <input
                          type="date"
                          min={today}
                          value={checkIn}
                          onChange={(e) => {
                            setCheckIn(e.target.value);
                            if (e.target.value >= checkOut) {
                              const d = new Date(e.target.value);
                              d.setDate(d.getDate() + 1);
                              setCheckOut(d.toISOString().slice(0, 10));
                            }
                          }}
                        />
                      </Field>
                      <Field label="Check-out" icon={<Calendar size={16} />}>
                        <input type="date" min={checkIn} value={checkOut} onChange={(e) => setCheckOut(e.target.value)} />
                      </Field>
                    </div>
                    <div className={s.two}>
                      <Field label="Guests" icon={<Users size={16} />}>
                        <input
                          type="number"
                          min={1}
                          max={10}
                          value={guests}
                          onChange={(e) => setGuests(Math.max(1, Number(e.target.value)))}
                        />
                      </Field>
                      <Field label="Rooms" icon={<Bed size={16} />}>
                        <input
                          type="number"
                          min={1}
                          max={5}
                          value={numRooms}
                          onChange={(e) => setNumRooms(Math.max(1, Number(e.target.value)))}
                        />
                      </Field>
                    </div>
                    <div className={s.from}>
                      {nights} night{nights > 1 ? 's' : ''}, from <strong>₹{roomFrom.toLocaleString('en-IN')}</strong>
                    </div>
                  </>
                ) : (
                  <>
                    <div className={s.two}>
                      <Field label="Date" icon={<Calendar size={16} />}>
                        <input type="date" min={today} value={checkIn} onChange={(e) => setCheckIn(e.target.value)} />
                      </Field>
                      <Field label="Start time" icon={<Clock size={16} />}>
                        <input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
                      </Field>
                    </div>
                    {startPast && <p role="alert" style={{ margin: 0, fontSize: 13, color: '#b91c1c', fontWeight: 600 }}>This start time has already passed. Pick a later time.</p>}
                    <div className={s.two}>
                      <Field label="Duration" icon={<Clock size={16} />}>
                        <select value={duration} onChange={(e) => setDuration(Number(e.target.value))}>
                          {[1, 2, 3, 4, 6, 8, 12].map((h) => (
                            <option key={h} value={h}>
                              {h} hr
                            </option>
                          ))}
                        </select>
                      </Field>
                      <Field label="Guests" icon={<Users size={16} />}>
                        <input
                          type="number"
                          min={seatSel.length || 1}
                          max={seatSel.length ? seatCap : 4}
                          value={guests}
                          onChange={(e) => {
                            const v = Math.max(seatSel.length || 1, Number(e.target.value) || 1);
                            setGuests(seatSel.length ? Math.min(v, seatCap) : v);
                          }}
                        />
                      </Field>
                    </div>
                    {seatSel.length > 0 && <p style={{ margin: '0 0 8px', fontSize: 12, color: '#4a554d' }}>These pods fit up to {seatCap} guest{seatCap > 1 ? 's' : ''}.</p>}
                    <div className={s.from}>
                      {duration} hr, from <strong>₹{podPriceForDuration(podFrom).toLocaleString('en-IN')}</strong>
                    </div>
                  </>
                )}

                {activeTab === 'pods' && seatSel.length > 0 ? (
                  <div className={s.summary} aria-live="polite">
                    <div className={s.sumHead}>
                      <strong>{seatSel.length === 1 ? 'Your pod' : `Your ${seatSel.length} pods`}</strong>
                      <button type="button" className={s.sumClear} onClick={() => setSeatSel([])}>Clear</button>
                    </div>
                    <ul className={s.sumList}>
                      {seatSel.map((x) => (
                        <li key={x.id}>
                          <span>{x.label}</span>
                          <span>₹{podPriceForDuration(x.hourlyRate).toLocaleString('en-IN')}</span>
                        </li>
                      ))}
                    </ul>
                    <div className={s.sumTotal}>
                      <span>{duration} hr from {startTime}</span>
                      <strong>₹{seatTotal.toLocaleString('en-IN')}</strong>
                    </div>
                    <p className={s.sumNote}>Before taxes. Taxes and the final total show at checkout.</p>
                    <button type="button" className={s.btn} style={{ width: '100%' }} onClick={bookSeats}>
                      {seatSel.length > 1 ? `Book ${seatSel.length} pods` : 'Book this pod'}
                    </button>
                  </div>
                ) : (
                  <div className={s.hint}>
                    {activeTab === 'pods'
                      ? <>Tap free pods on the map. Your pods and total show here.</>
                      : <>Pick a room in the list and choose <strong>Reserve</strong> to continue.</>}
                    <button type="button" className={s.sumGhost} onClick={() => document.getElementById('property-units')?.scrollIntoView({ behavior: 'smooth' })}>
                      {activeTab === 'pods' ? 'Go to the pod map' : 'See rooms'}
                    </button>
                  </div>
                )}

                <div className={s.checks}>
                  <div><Zap size={16} /> Instant confirmation</div>
                  <div><ShieldCheck size={16} /> Private rest spaces</div>
                  <div><CheckCircle2 size={16} /> Cancellation terms shown at checkout</div>
                  <div><Clock size={16} /> Check property arrival instructions</div>
                </div>
              </div>
            </div>

            <div className={s.why}>
              <h2>Why book on Naploo</h2>
              <div><ShieldCheck size={18} /> Trusted and verified properties</div>
              <div><Clock size={18} /> Flexible hourly and overnight stays</div>
              <div><CheckCircle2 size={18} /> Secure payment, no hidden charges</div>
            </div>
          </aside>
        </div>
      </div>
      {activeTab === 'pods' && seatSel.length > 0 ? (
        <div className={s.mobileBook} role="region" aria-label="Selected pods">
          <span>{seatSel.length} pod{seatSel.length > 1 ? 's' : ''} · ₹{seatTotal.toLocaleString('en-IN')}</span>
          <strong onClick={bookSeats} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter') bookSeats(); }}>{seatSel.length > 1 ? `Book ${seatSel.length} pods` : 'Book pod'}</strong>
        </div>
      ) : (
      <a className={s.mobileBook} href={bookingVisible ? '#property-units' : '#booking-panel'}><span>{activeTab === 'pods' ? `${duration} hr from ₹${podPriceForDuration(podFrom).toLocaleString('en-IN')}` : `From ₹${roomFrom.toLocaleString('en-IN')} / night`}</span><strong>{bookingVisible ? 'View stay options →' : 'Choose your stay →'}</strong></a>
      )}
      <PortalCta href="/search?mode=pods" label="Search more stays" />
    </div>
  );
}

function Field({ label, icon, children }: { label: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <label className={s.field}>
      <span className="lbl" style={{ display: 'block', fontSize: 13, color: '#4a554d' }}>{label}</span>
      <span style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 2 }}>
        {icon}
        {children}
      </span>
    </label>
  );
}


function GuestReviews({ hotelId }: { hotelId: string }) {
  const [list, setList] = useState<GuestReview[] | null>(null);
  useEffect(() => {
    if (!hotelId) return;
    let live = true;
    getHotelReviews(hotelId).then((r) => live && setList(r)).catch(() => live && setList([]));
    return () => { live = false; };
  }, [hotelId]);
  if (!list || list.length === 0) return null;
  return (
    <section>
      <h2 id="property-reviews" className={s.h2}>Guest reviews</h2>
      <div style={{ display: 'grid', gap: 14 }}>
        {list.slice(0, 6).map((r) => (
          <article key={r.id} style={{ borderBottom: '1px solid #dfe8df', paddingBottom: 14 }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 16 }}>
              <strong>{r.guest}</strong>
              <span aria-label={`${r.rating} out of 5`} style={{ color: '#9a6b00' }}>{'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)}</span>
              <span style={{ color: '#5b6b60', fontSize: 14 }}>{new Date(r.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
            </div>
            {r.title && <p style={{ margin: '6px 0 0', fontWeight: 600 }}>{r.title}</p>}
            {r.body && <p style={{ margin: '4px 0 0', lineHeight: 1.5 }}>{r.body}</p>}
            {r.reply && <p style={{ margin: '8px 0 0', padding: '8px 12px', background: '#e9f1ea', borderRadius: 10, fontSize: 15 }}><strong>Reply from the property:</strong> {r.reply}</p>}
          </article>
        ))}
      </div>
    </section>
  );
}
