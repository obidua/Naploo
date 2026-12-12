'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Home, Search, CalendarDays, UserRound } from 'lucide-react';
import { useAuthStore } from '@/store/auth';
import s from './MobileBottomNav.module.css';

export default function MobileBottomNav() {
  const pathname = usePathname();
  const { isAuthenticated } = useAuthStore();
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const links = [
    { name: 'Home', icon: Home, href: '/', active: pathname === '/' },
    { name: 'Explore', icon: Search, href: '/search?mode=pods', active: pathname === '/search' || pathname.startsWith('/property') || pathname.startsWith('/pods') },
    { name: 'My bookings', icon: CalendarDays, href: '/profile/bookings', active: pathname === '/profile/bookings' },
    { name: 'Account', icon: UserRound, href: ready && isAuthenticated ? '/profile' : '/login', active: pathname === '/profile' },
  ];
  return <nav className={s.nav} aria-label="Mobile navigation">{links.map(({name, icon:Icon, href, active}) => <Link key={name} href={href} aria-current={active ? 'page' : undefined}><Icon size={21} strokeWidth={active ? 2.2 : 1.7}/><span>{name}</span></Link>)}</nav>;
}
