'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import s from './SectionNav.module.css';

type SectionLink = { id: string; label: string };

/** A single, viewport-safe row of links that stays below the site header. */
export default function SectionNav({ links: supplied }: { links?: SectionLink[] }) {
  const pathname = usePathname();
  const nav = useRef<HTMLElement>(null);
  const [links, setLinks] = useState<SectionLink[]>(supplied || []);
  const [active, setActive] = useState('');
  const skipAuto = ['/search', '/terms', '/privacy', '/cookies', '/refund'].includes(pathname) || pathname.startsWith('/profile');

  useEffect(() => {
    if (supplied) { setLinks(supplied); return; }
    if (skipAuto) return;
    const headings = Array.from(nav.current?.parentElement?.querySelectorAll('h2') || [])
      .filter(h => !h.closest('footer, aside, [data-portal-cta]'));
    const collected = headings.slice(0, 8).map((heading, i) => {
      if (!heading.id) heading.id = `page-section-${i + 1}`;
      return { id: heading.id, label: heading.textContent?.trim() || `Section ${i + 1}` };
    });
    if (collected.length >= 3) setLinks(collected);
  }, [pathname, supplied, skipAuto]);

  useEffect(() => {
    if (!links.length) return;
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const offset = (nav.current?.getBoundingClientRect().bottom || 120) + 24;
        let current = links[0].id;
        for (const link of links) {
          if ((document.getElementById(link.id)?.getBoundingClientRect().top ?? Infinity) <= offset) current = link.id;
        }
        setActive(current);
      });
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => { cancelAnimationFrame(frame); window.removeEventListener('scroll', update); };
  }, [links]);

  useEffect(() => {
    const link = nav.current?.querySelector<HTMLElement>(`[href="#${active}"]`);
    if (!link || !nav.current) return;
    const left = link.offsetLeft - nav.current.clientWidth / 2 + link.clientWidth / 2;
    nav.current.scrollTo({ left, behavior: 'smooth' });
  }, [active]);

  return <nav ref={nav} className={s.nav} aria-label="On this page" hidden={!links.length}>
    {links.map(link => <a key={link.id} href={`#${link.id}`} aria-current={active === link.id ? 'location' : undefined}>{link.label}</a>)}
  </nav>;
}
