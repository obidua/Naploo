import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { useEffect, useState } from 'react';

interface User {
  id: string;
  phone: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  avatar?: string;
  role?: string;
  status?: string;
  city?: string;
  state?: string;
  phoneVerified?: boolean;
  emailVerified?: boolean;
  createdAt?: string;
}

interface AuthState {
  user: User | null;
  token: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  
  setUser: (user: User) => void;
  setTokens: (token: string, refreshToken: string) => void;
  updateUser: (data: Partial<User>) => void;
  logout: () => void;
  setLoading: (loading: boolean) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      refreshToken: null,
      isAuthenticated: false,
      isLoading: false,
      
      setUser: (user) => set({ user, isAuthenticated: true }),
      
      setTokens: (token, refreshToken) => set({ token, refreshToken }),
      
      updateUser: (data) => {
        const current = get().user;
        if (current) {
          set({ user: { ...current, ...data } });
        }
      },
      
      logout: () => {
        // Also clear legacy localStorage key
        if (typeof window !== 'undefined') {
          localStorage.removeItem('naploo_user');
        }
        set({
          user: null,
          token: null,
          refreshToken: null,
          isAuthenticated: false,
        });
      },
      
      setLoading: (isLoading) => set({ isLoading }),
    }),
    {
      name: 'naploo-auth',
      // A stored user without a token is a half-logged-out leftover: treat as logged out.
      merge: (persisted, current) => {
        const p = persisted as Partial<AuthState> | undefined;
        if (!p || !p.token) {
          return { ...current, user: null, token: null, refreshToken: null, isAuthenticated: false };
        }
        return { ...current, ...p };
      },
      partialize: (state) => ({
        user: state.user,
        token: state.token,
        refreshToken: state.refreshToken,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
);

/**
 * True once the persisted auth state has been read from localStorage.
 * On a page reload the first client render uses the empty server snapshot, so
 * route guards must wait for this before deciding the visitor is logged out.
 */
export function useAuthHydrated(): boolean {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    const p = useAuthStore.persist;
    if (p.hasHydrated()) setHydrated(true);
    return p.onFinishHydration(() => setHydrated(true));
  }, []);
  return hydrated;
}
