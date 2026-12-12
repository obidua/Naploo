"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, ChevronDown, Globe2, Mail, MapPin, Menu, Phone, UserRound, X } from "lucide-react";
import { EMAILS, PHONES, ADDRESS } from "@/data/company";
import { useAuthStore } from "@/store/auth";
import styles from "../home/RestPortal.module.css";
import page from "./Portal.module.css";
import SectionNav from "./SectionNav";

export function PortalHeader() {
  const { isAuthenticated } = useAuthStore();
  const [ready, setReady] = useState(false);
  const [menu, setMenu] = useState(false);
  const pathname = usePathname();
  useEffect(() => setReady(true), []);
  useEffect(() => setMenu(false), [pathname]);
  useEffect(() => {
    if (!menu) return;
    const close = (event: KeyboardEvent) => { if (event.key === 'Escape') setMenu(false); };
    document.addEventListener('keydown', close);
    return () => document.removeEventListener('keydown', close);
  }, [menu]);
  return (
    <div className={`${styles.page} ${styles.stickyBar}`} style={{ minHeight: "auto" }}>
      <header className={styles.header}>
        <Link href="/" className={styles.logo}>
          NAPLOO<sup>®</sup>
          <small>Sleep Pods & Pod Hotels</small>
        </Link>
        <nav
          id="portal-main-menu"
          className={`${styles.nav} ${menu ? styles.navOpen : ""}`}
          aria-label="Main navigation"
        >
          <Link href="/search">
            Explore Stays <ChevronDown size={13} />
          </Link>
          <Link href="/profile/bookings" aria-current={pathname?.startsWith("/profile/bookings") ? "page" : undefined}>My Bookings</Link>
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
          aria-controls="portal-main-menu"
          onClick={() => setMenu(!menu)}
        >
          {menu ? <X /> : <Menu />}
        </button>
      </header>
    </div>
  );
}

export function PortalFooter() {
  return (
    <div className={styles.page} style={{ minHeight: "auto" }}>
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

/** Page frame: header, optional children, footer. Matches the homepage look. */
export function PortalFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className={page.frame}>
      <PortalHeader />
      <main>{children}</main>
      <PortalFooter />
    </div>
  );
}

/** Page hero: serif title over the warm pod photo, as in the reference pages. */
export function PageHero({
  title,
  subtitle,
  image = "/images/naploo-lobby.webp",
  children,
}: {
  title: string;
  subtitle?: string;
  image?: string;
  children?: React.ReactNode;
}) {
  return (
    <><section
      className={page.hero}
      style={{
        backgroundImage: `linear-gradient(90deg,rgba(250,248,242,.97),rgba(250,248,242,.78) 40%,rgba(250,248,242,0) 72%),url("${image}")`,
      }}
    >
      <div className={page.heroInner}>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
        {children}
      </div>
    </section><SectionNav /></>
  );
}

/** Closing green band used at the end of every page. */
export function PortalCta({
  title = "Ready to rest better?",
  text = "Book sleep pods, capsule hotels and pod hotels on Naploo today.",
  href = "/search?mode=pods",
  label = "Search stays now",
}: {
  title?: string;
  text?: string;
  href?: string;
  label?: string;
}) {
  return (
    <section
      data-portal-cta
      className={page.cta}
      style={{ backgroundImage: `linear-gradient(90deg,#004535 30%,#004535aa 65%,#00453533),url("/images/naploo-lobby.webp")` }}
    >
      <div>
        <h2>{title}</h2>
        <p>{text}</p>
      </div>
      <Link href={href}>
        {label} <ArrowRight size={18} />
      </Link>
    </section>
  );
}
