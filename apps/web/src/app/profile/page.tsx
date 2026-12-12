'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Calendar, LogOut, ChevronRight, Phone, Mail, HelpCircle, Search } from 'lucide-react';
import { authApi } from '@/lib/api';
import { useAuthStore, useAuthHydrated } from '@/store/auth';
import styles from './Profile.module.css';

export default function ProfilePage() {
  const { user, token, refreshToken, logout, setUser } = useAuthStore();
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const hydrated = useAuthHydrated();

  useEffect(() => {
    if (!hydrated) return;
    if (!user || !token) {
      router.push('/login');
      setLoading(false);
      return;
    }
    // Fetch fresh profile from API
    authApi.getMe().then(res => {
      // Ignore a late response if the user logged out while it was in flight.
      if (res.data?.user && useAuthStore.getState().token) {
        const u = res.data.user;
        setUser({
          id: u.id,
          phone: u.phone,
          firstName: u.firstName || undefined,
          lastName: u.lastName || undefined,
          email: u.email || undefined,
          avatar: u.avatar || undefined,
          role: u.role,
          status: u.status,
          city: u.city || undefined,
          state: u.state || undefined,
          phoneVerified: u.phoneVerified,
          emailVerified: u.emailVerified,
          createdAt: u.createdAt,
        });
      }
    }).catch(() => {
      // Token might be expired, try to stay on page with cached data
    }).finally(() => setLoading(false));
  }, [router, user, token, setUser, hydrated]);

  const handleLogout = async () => {
    try {
      await authApi.logout(refreshToken || undefined);
    } catch {
      // ignore
    }
    logout();
    router.push('/');
  };

  const getInitials = (firstName?: string, lastName?: string, phone?: string) => {
    if (firstName && lastName) {
      return (firstName[0] + lastName[0]).toUpperCase();
    }
    if (firstName) {
      return firstName.slice(0, 2).toUpperCase();
    }
    return phone?.slice(-2) || 'U';
  };

  const displayName = user ? [user.firstName, user.lastName].filter(Boolean).join(' ') || 'User' : 'User';

  if (loading) {
    return (
      <div className={styles.page}>
        <div className={styles.loading}>
          <div className={styles.spin} role="status" aria-label="Loading" />
        </div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <div className={styles.page}>
      <div className={styles.wrap}>
        <section className={styles.head}>
          <div className={styles.avatar} aria-hidden="true">
            {getInitials(user?.firstName, user?.lastName, user?.phone)}
          </div>
          <div className={styles.who}>
            <h1>{displayName}</h1>
            <div className={styles.meta}><Phone size={18} /> {user?.phone}</div>
            {user?.email && <div className={styles.meta}><Mail size={18} /> {user.email}</div>}
          </div>
        </section>

        <h2 className={styles.h2}>Your account</h2>
        <div className={styles.grid}>
          <Link href="/profile/bookings" className={styles.tile}>
            <Calendar size={28} />
            <div>
              <strong>My bookings</strong>
              <span>See upcoming and past stays</span>
            </div>
          </Link>
          <Link href="/search" className={styles.tile}>
            <Search size={28} />
            <div>
              <strong>Find a pod</strong>
              <span>Search pods by city and time</span>
            </div>
          </Link>
        </div>

        <div className={styles.list}>
          <Link href="/help" className={styles.row}>
            <HelpCircle size={22} />
            <span>Help and support</span>
            <ChevronRight size={20} />
          </Link>
        </div>

        <button type="button" onClick={handleLogout} className={styles.logout}>
          <LogOut size={20} />
          Log out
        </button>
      </div>
    </div>
  );
}
