"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BedDouble,
  Building2,
  CalendarDays,
  Check,
  ChevronDown,
  Clock3,
  Globe2,
  Heart,
  MapPin,
  Menu,
  Plane,
  Search,
  ShieldCheck,
  Star,
  Zap,
  Layers3,
  Box,
  Headphones,
  Mail,
  Phone,
  UserRound,
  X,
} from "lucide-react";
import { EMAILS, PHONES, ADDRESS } from "@/data/company";
import { properties } from "@/data/properties";
import { searchHotels, prefetchHotel } from "@/lib/naploo";
import styles from "./RestPortal.module.css";
import { useAuthStore } from "@/store/auth";

const hall = "/images/naploo-lobby.webp";
const cosmos = "/images/naploo-lobby.webp";
const galaxy = "/images/galaxy-pod.webp";
const space = "/images/space-pod.webp";
const categories = [
  { name: "All stays", icon: BedDouble },
  { name: "Capsule hotels", icon: Box },
  { name: "Airport pods", icon: Plane },
  { name: "Pod hotels", icon: Building2 },
  { name: "Pods + private rooms", icon: BedDouble },
];
const destinations = [
  "Delhi",
  "Mumbai",
  "Bangalore",
  "Hyderabad",
  "Chennai",
  "Pune",
];
const destinationImages = [
  "photo-1587474260584-136574528ed5",
  "photo-1570168007204-dfb528c6958f",
  "photo-1596176530529-78163a4f7af2",
  "photo-1696941515998-d83f24967aca",
  "photo-1582510003544-4d00b7f74220",
  "photo-1553064483-f10fe837615f",
];

const sampleStays = [
  {
    ...properties[0],
    id: "sample-delhi",
    name: "Naploo AeroHub – Delhi T3",
    city: "Delhi (DEL) – Airport Transit",
    podStartPrice: 200,
    rating: 4.7,
    reviews: 2348,
  },
  {
    ...properties[1],
    id: "sample-mumbai",
    name: "Galaxy Pod Hotel – Mumbai",
    city: "Andheri East, Mumbai",
    podStartPrice: 200,
    rating: 4.6,
    reviews: 1890,
  },
  {
    ...properties[2],
    id: "sample-bengaluru",
    name: "Space Transit Pods – Bengaluru",
    city: "BLR Airport Area",
    podStartPrice: 180,
    rating: 4.5,
    reviews: 1320,
  },
  {
    ...properties[3],
    id: "sample-hyderabad",
    name: "Cosmos City Pods – Hyderabad",
    city: "HITEC City, Hyderabad",
    podStartPrice: 200,
    rating: 4.6,
    reviews: 960,
  },
];
const sampleCities = ["Delhi", "Mumbai", "Bangalore", "Hyderabad"];

export default function RestPortal() {
  const { isAuthenticated } = useAuthStore();
  const [ready, setReady] = useState(false);
  const [liveProperties, setLiveProperties] = useState<typeof properties>([]);
  useEffect(() => {
    let active = true;
    searchHotels({ mode: "pods", sortBy: "recommended" })
      .then((items) => {
        if (active) { setLiveProperties(items); items.slice(0, 4).forEach((p) => prefetchHotel(p.id)); }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  const featured = liveProperties.length ? liveProperties : sampleStays;
  const [category, setCategory] = useState("All stays");
  const visibleStays = featured.filter((p) => {
    if (category === "Airport pods")
      return /airport|aerohub|transit/i.test(
        `${p.name} ${p.city} ${p.address}`,
      );
    if (category === "Pod hotels") return p.type === "hotel";
    if (category === "Pods + private rooms") return p.roomsCount > 0;
    return p.podsCount > 0;
  });
  const [today, setToday] = useState("");
  const [overnight, setOvernight] = useState(false);
  const [menu, setMenu] = useState(false);
  const [saved, setSaved] = useState<string[]>([]);
  const [date, setDate] = useState("");
  useEffect(() => {
    setReady(true);
    const d = new Date();
    const localDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    setDate(localDate);
    setToday(localDate);
    try {
      const stored = JSON.parse(
        localStorage.getItem("naploo-saved-properties") || "[]",
      );
      setSaved(
        Array.isArray(stored)
          ? stored.filter((id: unknown) => typeof id === "string")
          : [],
      );
    } catch {}
  }, []);
  function toggleSave(id: string) {
    setSaved((current) => {
      const next = current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id];
      localStorage.setItem("naploo-saved-properties", JSON.stringify(next));
      return next;
    });
  }
  return (
    <div className={styles.page}>
      <div className={styles.stickyBar}>
      <header className={styles.header}>
        <Link href="/" className={styles.logo}>
          NAPLOO<sup>®</sup>
          <small>Sleep Pods & Pod Hotels</small>
        </Link>
        <nav
          className={`${styles.nav} ${menu ? styles.navOpen : ""}`}
          aria-label="Main navigation"
        >
          <Link href="/search">
            Explore Stays <ChevronDown size={13} />
          </Link>
          <Link href="/profile/bookings">My Bookings</Link>
          <Link className={styles.outline} href="/partner">
            List your Property
          </Link>
        </nav>
        <div className={styles.account}>
          <span>
            <Globe2 size={17} /> EN <ChevronDown size={12} />
          </span>
          <span>INR (₹)</span>
          <Link
            className={styles.green}
            href={ready && isAuthenticated ? "/profile" : "/login"}
          >
            <UserRound size={15} />{" "}
            {ready && isAuthenticated ? "My Account" : "Sign In"}
          </Link>
        </div>
        <button
          className={styles.menu}
          aria-label="Toggle navigation"
          aria-expanded={menu}
          onClick={() => setMenu(!menu)}
        >
          {menu ? <X /> : <Menu />}
        </button>
      </header>
      </div>
      <section
        className={styles.hero}
        style={{
          backgroundImage: `linear-gradient(90deg,rgba(250,248,242,.97),rgba(250,248,242,.72) 38%,rgba(250,248,242,0) 70%),url("${hall}")`,
        }}
      >
        <div className={styles.heroCopy}>
          <h1>Find your space to rest.</h1>
          <i />
          <p>
            Discover capsule hotels, sleep pods and private rooms at pod hotels.
          </p>
        </div>
        <div className={styles.booking}>
          <div className={styles.tabs}>
            <button
              className={!overnight ? styles.active : ""}
              aria-pressed={!overnight}
              onClick={() => setOvernight(false)}
            >
              <Clock3 size={21} /> Hourly Stays
            </button>
            <button
              className={overnight ? styles.active : ""}
              aria-pressed={overnight}
              onClick={() => setOvernight(true)}
            >
              <BedDouble size={23} /> Overnight Stays
            </button>
          </div>
          <form className={styles.search} action="/search">
            <input
              type="hidden"
              name="mode"
              value={overnight ? "rooms" : "pods"}
            />
            <label className={styles.location}>
              <MapPin />
              <span>
                <b>Where do you want to rest?</b>
                <input
                  name="location"
                  placeholder="City, airport, station or area"
                  list="rest-cities"
                />
                <datalist id="rest-cities">
                  {destinations.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </span>
            </label>
            <label>
              <CalendarDays />
              <span>
                <b>Check-in</b>
                <input
                  aria-label="Check-in date"
                  type="date"
                  name="checkIn"
                  value={date}
                  min={today || undefined}
                  required
                  onChange={(e) => setDate(e.target.value)}
                />
              </span>
            </label>
            {overnight ? (
              <label>
                <CalendarDays />
                <span>
                  <b>Check-out</b>
                  <input
                    aria-label="Check-out date"
                    type="date"
                    name="checkOut"
                    min={date}
                    required
                  />
                </span>
              </label>
            ) : (
              <label>
                <Clock3 />
                <span>
                  <b>Duration</b>
                  <select name="duration" defaultValue="3">
                    {[1, 2, 3, 4, 6, 8, 12].map((n) => (
                      <option key={n} value={n}>
                        {n} {n === 1 ? "Hour" : "Hours"}
                      </option>
                    ))}
                  </select>
                </span>
              </label>
            )}
            <label>
              <UserRound />
              <span>
                <b>Guests</b>
                <select name="guests">
                  {[1, 2, 3, 4].map((n) => (
                    <option key={n} value={n}>
                      {n} {n === 1 ? "Guest" : "Guests"}
                    </option>
                  ))}
                </select>
              </span>
            </label>
            <button className={styles.green} type="submit">
              <Search size={20} /> Search Stays
            </button>
          </form>
        </div>
      </section>

      <div className={styles.content}>
        <nav className={styles.categories} aria-label="Stay categories">
          {categories.map(({ name, icon: Icon }) => (
            <button
              key={name}
              onClick={() => setCategory(name)}
              aria-pressed={category === name}
              className={category === name ? styles.categoryActive : ""}
            >
              <Icon size={20} />
              {name}
            </button>
          ))}
        </nav>
        <section className={styles.listings}>
          <div className={styles.sectionHead}>
            <h2>Featured stays with pods</h2>
            {liveProperties.length ? (
              <Link href="/search?mode=pods">
                View all stays <ArrowRight size={16} />
              </Link>
            ) : (
              <span className={styles.sampleNote}>
                Illustrative listings · not real availability
              </span>
            )}
          </div>
          <div className={styles.cards}>
            {visibleStays.slice(0, 4).map((property) => {
              const i = featured.indexOf(property);
              const href = liveProperties.length
                ? `/property/${property.id}`
                : `/search?mode=pods&location=${sampleCities[i]}`;
              return (
                <article key={property.id} className={styles.card}>
                  <div className={styles.cardImage}>
                    <Link href={href}>
                      <img
                        src={
                          liveProperties.length
                            ? property.images[0] || hall
                            : [hall, galaxy, space, cosmos][i]
                        }
                        alt={`${property.name} pod stay`}
                      />
                    </Link>
                    <button
                      aria-label={`${saved.includes(property.id) ? "Unsave" : "Save"} ${property.name}`}
                      aria-pressed={saved.includes(property.id)}
                      onClick={() => toggleSave(property.id)}
                    >
                      <Heart
                        size={23}
                        fill={saved.includes(property.id) ? "white" : "none"}
                      />
                    </button>
                  </div>
                  <div className={styles.cardBody}>
                    <div className={styles.cardTitle}>
                      <Link href={href}>{property.name}</Link>
                      <span>
                        <Star size={13} fill="#e5a020" stroke="#e5a020" />
                        {property.rating}
                      </span>
                    </div>
                    <p>
                      <MapPin size={12} />
                      {property.city}
                    </p>
                    <div className={styles.tags}>
                      <span>Sleep Pod</span>
                      {property.roomsCount > 0 && <span>Private Room</span>}
                    </div>
                    <div className={styles.price}>
                      From <b>₹{property.podStartPrice}</b> / hour{" "}
                      <span>
                        {liveProperties.length ? "View stay →" : "Sample stay"}
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
          {!visibleStays.length && (
            <div className={styles.empty}>
              No featured stays in this category yet.{" "}
              <Link href="/search?mode=pods">Explore all stays →</Link>
            </div>
          )}
        </section>
        <section>
          <div className={styles.sectionHead}>
            <h2>Explore by destination</h2>
            <Link className={styles.outline} href="/locations">
              View all destinations <ArrowRight size={15} />
            </Link>
          </div>
          <div className={styles.destinations}>
            {destinations.map((city, i) => (
              <Link key={city} href={`/search?mode=pods&location=${city}`}>
                <img
                  loading="lazy"
                  src={`https://images.unsplash.com/${destinationImages[i]}?auto=format&fit=crop&w=500&q=85`}
                  alt={city}
                />
                <span>{city === "Bangalore" ? "Bengaluru" : city}</span>
              </Link>
            ))}
          </div>
        </section>
        <section>
          <div className={styles.sectionHead}>
            <h2>Why choose Naploo?</h2>
          </div>
          <div className={styles.benefits}>
            {[
              {
                icon: Clock3,
                title: "Pay only for the time you need",
                text: "Flexible hourly and overnight stays. No unnecessary nights.",
              },
              {
                icon: ShieldCheck,
                title: "Safe & private stays",
                text: "A space of your own to switch off, get comfortable and recharge.",
              },
              {
                icon: Zap,
                title: "Simple, instant booking",
                text: "Find your stay, compare your options and book in a few steps.",
              },
              {
                icon: Plane,
                title: "Airport & station convenience",
                text: "Find a place to rest along your route, between journeys.",
              },
              {
                icon: Layers3,
                title: "Pod-first, curated stays",
                text: "Discover pod hotels and properties with pods and private rooms.",
              },
            ].map(({ icon: Icon, title, text }) => (
              <article key={title}>
                <Icon />
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </section>
        <section>
          <div className={styles.sectionHead}>
            <h2>How it works?</h2>
          </div>
          <div className={styles.steps}>
            {[
              {
                icon: Search,
                title: "Search",
                text: "Find sleep pods and pod hotels at your location.",
              },
              {
                icon: BedDouble,
                title: "Choose pod / property",
                text: "Compare options, check amenities and pick your space.",
              },
              {
                icon: CalendarDays,
                title: "Book your stay",
                text: "Choose your dates, hours and guests. Confirm your booking.",
              },
              {
                icon: Headphones,
                title: "Check in and rest",
                text: "Arrive, check in and enjoy a comfortable, private space.",
              },
            ].map(({ icon: Icon, title, text }, i) => (
              <article key={title}>
                <span className={styles.stepNumber}>{i + 1}</span>
                <div>
                  <h3>
                    <Icon size={20} />
                    {title}
                  </h3>
                  <p>{text}</p>
                </div>
                {i < 3 && <ArrowRight className={styles.stepArrow} size={18} />}
              </article>
            ))}
          </div>
        </section>
        <section className={styles.partner}>
          <div className={styles.partnerIntro}>
            <span className={styles.eyebrow}>GROW WITH NAPLOO</span>
            <h2>
              List your property
              <br />
              on Naploo
            </h2>
            <p>
              Have a property with sleep pods? Reach travellers looking for a
              better place to pause. List your pods, or pods with private rooms,
              on a platform built around rest.
            </p>
            <div className={styles.actions}>
              <Link className={styles.green} href="/partner">
                List your Property
              </Link>
              <Link className={styles.outline} href="/contact">
                Partner with Sales
              </Link>
            </div>
          </div>
          <Link href="/partner" className={styles.partnerCard}>
            <img
              loading="lazy"
              src={hall}
              alt="Sleep pods at a capsule hotel"
            />
            <div>
              <h3>
                <Box size={21} />
                Only Pods
              </h3>
              <p>
                <Check size={14} />
                Properties with sleep pods / capsule pods only.
              </p>
              <p>
                <Check size={14} />
                Ideal for transit, short stays and budget travellers.
              </p>
            </div>
          </Link>
          <Link href="/partner" className={styles.partnerCard}>
            <img
              loading="lazy"
              src={galaxy}
              alt="Comfortable private sleeping space"
            />
            <div>
              <h3>
                <BedDouble size={21} />
                Pods + Private Rooms
              </h3>
              <p>
                <Check size={14} />
                Properties with pods along with private rooms.
              </p>
              <p>
                <Check size={14} />
                More choice for solo travellers and longer stays.
              </p>
            </div>
          </Link>
        </section>
        <section className={styles.journeys}>
          <div>
            <span className={styles.eyebrow}>
              A LITTLE REST GOES A LONG WAY
            </span>
            <h2>A space for every journey.</h2>
            <p>
              Between flights, before a meeting, or just when you need a pause.
            </p>
          </div>
          <div>
            <Plane />
            <h3>The in-between flights rest</h3>
            <p>Turn a long layover into time to recharge.</p>
          </div>
          <div>
            <Building2 />
            <h3>A break in the city</h3>
            <p>Find a quiet space between your plans.</p>
          </div>
          <div>
            <BedDouble />
            <h3>A good night, your way</h3>
            <p>Explore comfortable overnight pod stays.</p>
          </div>
        </section>
        <section>
          <div className={styles.sectionHead}>
            <h2>Frequently asked questions</h2>
            <Link className={styles.outline} href="/faqs">
              View all FAQs <ArrowRight size={15} />
            </Link>
          </div>
          <div className={styles.faqs}>
            {[
              [
                "What is Naploo?",
                "Naploo helps you discover and book sleep pods, capsule hotels and private rooms at properties with pods. Choose an hourly or overnight stay to suit your journey.",
              ],
              [
                "Can I book a sleep pod for a few hours?",
                "Yes. Select Hourly stays, choose your check-in date and duration, then search. Available options and prices depend on the property.",
              ],
              [
                "Do properties on Naploo have only pods?",
                "Properties can offer only sleep pods, or pods along with private rooms. Each property page shows its available accommodation and amenities.",
              ],
              [
                "How do I check in at a pod property?",
                "Follow the check-in instructions in your booking confirmation. Bring your booking details and a valid ID; individual property policies may apply.",
              ],
            ].map(([question, answer]) => (
              <details key={question}>
                <summary>
                  {question}
                  <ChevronDown size={16} />
                </summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </section>
        <section
          className={styles.finalCta}
          style={{
            backgroundImage: `linear-gradient(90deg,#004535 30%,#004535aa 65%,#00453533),url("${hall}")`,
          }}
        >
          <div>
            <h2>Ready to rest better?</h2>
            <p>
              Book sleep pods, capsule hotels and pod hotels on Naploo today.
            </p>
          </div>
          <Link href="/search?mode=pods">
            Search stays now <ArrowRight size={18} />
          </Link>
        </section>
      </div>
      <footer className={styles.footer}>
        <div className={styles.footerInner}>
          <div className={styles.footerBrand}>
            <Link href="/">
              NAPLOO<sup>®</sup>
            </Link>
            <p>Sleep Pods & Pod Hotels</p>
            <p>
              A better place to pause.
              <br />
              Find your space to rest.
            </p>
          </div>
          {[
            {
              title: "Company",
              links: [
                ["About Naploo", "/about"],
                ["Careers", "/careers"],
                ["Contact us", "/contact"],
              ],
            },
            {
              title: "For Property Partners",
              links: [
                ["List your Property", "/partner"],
                ["Partner with Sales", "/contact"],
                ["Partner portal", "/partner/portal"],
              ],
            },
            {
              title: "Help & Support",
              links: [
                ["FAQs", "/faqs"],
                ["Booking support", "/help"],
                ["Cancellations & refunds", "/refund"],
                ["Safety & policies", "/safety"],
              ],
            },
            {
              title: "Legal",
              links: [
                ["Terms of service", "/terms"],
                ["Privacy policy", "/privacy"],
                ["Cookie policy", "/cookies"],
              ],
            },
          ].map((group) => (
            <div key={group.title}>
              <h3>{group.title}</h3>
              {group.links.map(([label, href]) => (
                <Link href={href} key={label}>
                  {label}
                </Link>
              ))}
            </div>
          ))}
          <div className={styles.footerContact}>
            <h3>Stay connected</h3>
            <a href={`tel:${PHONES.supportRaw}`}>
              <Phone size={13} />
              {PHONES.support}
            </a>
            <a href={`mailto:${EMAILS.support}`}>
              <Mail size={13} />
              {EMAILS.support}
            </a>
            <span>
              <MapPin size={13} />
              {ADDRESS.city}, India
            </span>
            <Link href="/download">
              Get the Naploo app <ArrowRight size={13} />
            </Link>
          </div>
        </div>
        <div className={styles.copyright}>
          © {new Date().getFullYear()} Naploo · A BIDUA Industries product
        </div>
      </footer>
    </div>
  );
}
