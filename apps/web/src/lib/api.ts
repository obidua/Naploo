import { useAuthStore } from '@/store/auth';

const API_URL = process.env.NEXT_PUBLIC_API_URL || (typeof window !== 'undefined' ? `${window.location.protocol}//api.${window.location.hostname}` : 'http://localhost:3000');

interface ApiResponse<T> {
  data?: T;
  error?: string;
  status: number;
}

// Get auth tokens from zustand persisted store
function getAuthTokens() {
  if (typeof window === 'undefined') return { token: null, refreshToken: null };
  try {
    const stored = localStorage.getItem('naploo-auth');
    if (!stored) return { token: null, refreshToken: null };
    const parsed = JSON.parse(stored);
    return {
      token: parsed?.state?.token || null,
      refreshToken: parsed?.state?.refreshToken || null,
    };
  } catch {
    return { token: null, refreshToken: null };
  }
}

function accessTokenExpiresSoon(token: string): boolean {
  try {
    const exp = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).exp;
    return typeof exp === 'number' && exp * 1000 - Date.now() < 60_000;
  } catch {
    return false;
  }
}

async function request<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<ApiResponse<T>> {
  if (options.method && options.method !== 'GET') clearPrivateCache();
  let { token } = getAuthTokens();
  // An access token lasts 15 minutes. Renew it just before it runs out instead of failing a request first,
  // so a checkout left open for hours does not hit "Authentication required".
  if (token && accessTokenExpiresSoon(token) && !endpoint.includes('/auth/refresh')) {
    const fresh = await tryRefreshToken();
    if (fresh) token = fresh;
  }

  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...(token && { Authorization: `Bearer ${token}` }),
    ...options.headers,
  };

  try {
    const response = await fetch(`${API_URL}${endpoint}`, {
      ...options,
      headers,
    });

    const data = await response.json();

    if (!response.ok) {
      // If token expired, try to refresh
      if (response.status === 401 && token) {
        const refreshResult = await tryRefreshToken();
        if (refreshResult) {
          // Retry the original request with new token
          const retryHeaders: HeadersInit = {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${refreshResult}`,
            ...options.headers,
          };
          const retryResponse = await fetch(`${API_URL}${endpoint}`, {
            ...options,
            headers: retryHeaders,
          });
          const retryData = await retryResponse.json();
          if (retryResponse.ok) {
            return { data: retryData, status: retryResponse.status };
          }
        }
      }

      return {
        error: data.message || 'Something went wrong',
        status: response.status,
      };
    }

    return {
      data,
      status: response.status,
    };
  } catch (error) {
    return {
      error: 'Network error. Please try again.',
      status: 0,
    };
  }
}

// Try to refresh the access token
// One refresh at a time: refresh tokens are single use, so parallel callers share the same attempt.
let refreshInFlight: Promise<string | null> | null = null;
function tryRefreshToken(): Promise<string | null> {
  if (!refreshInFlight) refreshInFlight = doRefresh().finally(() => { refreshInFlight = null; });
  return refreshInFlight;
}

async function doRefresh(): Promise<string | null> {
  const { refreshToken } = getAuthTokens();
  if (!refreshToken) return null;

  try {
    const response = await fetch(`${API_URL}/api/v1/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken, client: 'web' }),
    });

    if (!response.ok) return null;
    
    const data = await response.json();
    if (data.success && data.accessToken) {
      // Update the zustand store via localStorage
      try {
        const stored = localStorage.getItem('naploo-auth');
        if (stored) {
          const parsed = JSON.parse(stored);
          parsed.state.token = data.accessToken;
          if (data.refreshToken) parsed.state.refreshToken = data.refreshToken;
          if (data.user) {
            parsed.state.user = data.user;
          }
          localStorage.setItem('naploo-auth', JSON.stringify(parsed));
        }
      } catch {}
      // Keep the in-memory store in step. Refresh tokens are single use: if the store kept the old one, its next
      // save would write the used token back to localStorage and the following refresh would end the session.
      try {
        useAuthStore.setState((s) => ({
          token: data.accessToken,
          refreshToken: data.refreshToken || s.refreshToken,
          ...(data.user ? { user: { ...(s.user as any), ...data.user } } : {}),
        }));
      } catch {}
      return data.accessToken;
    }
    return null;
  } catch {
    return null;
  }
}

// Stale-while-revalidate cache for public listing reads (search, nearby, hotel detail).
// A repeat visit shows the last result at once and refreshes it quietly in the background,
// so lists and property pages open without a loading state. Bookings, accounts and
// availability checks are never cached.
const CACHEABLE = /\/(search|nearby|hotels)(\/|\?|$)/;
const FRESH_MS = 60_000;
const STALE_MS = 30 * 60_000;
const memCache = new Map<string, { t: number; r: ApiResponse<any> }>();
const inFlight = new Map<string, Promise<ApiResponse<any>>>();

function readCache(key: string) {
  const m = memCache.get(key);
  if (m) return m;
  if (typeof window === 'undefined') return undefined;
  try {
    const raw = sessionStorage.getItem('nc:' + key);
    if (!raw) return undefined;
    const v = JSON.parse(raw);
    memCache.set(key, v);
    return v as { t: number; r: ApiResponse<any> };
  } catch {
    return undefined;
  }
}

function writeCache(key: string, r: ApiResponse<any>) {
  const v = { t: Date.now(), r };
  memCache.set(key, v);
  if (typeof window === 'undefined') return;
  try { sessionStorage.setItem('nc:' + key, JSON.stringify(v)); } catch { /* storage full: memory copy is enough */ }
}

function refresh<T>(endpoint: string): Promise<ApiResponse<T>> {
  let p = inFlight.get(endpoint);
  if (!p) {
    p = request<T>(endpoint, { method: 'GET' })
      .then((r) => { if (r.data !== undefined) writeCache(endpoint, r); return r; })
      .finally(() => { inFlight.delete(endpoint); });
    inFlight.set(endpoint, p);
  }
  return p as Promise<ApiResponse<T>>;
}

function cachedGet<T>(endpoint: string): Promise<ApiResponse<T>> {
  if (!CACHEABLE.test(endpoint) || /avail/i.test(endpoint)) return request<T>(endpoint, { method: 'GET' });
  const hit = readCache(endpoint);
  if (hit) {
    const age = Date.now() - hit.t;
    if (age < FRESH_MS) return Promise.resolve(hit.r as ApiResponse<T>);
    if (age < STALE_MS) { void refresh<T>(endpoint); return Promise.resolve(hit.r as ApiResponse<T>); }
  }
  return refresh<T>(endpoint);
}

/** Warm the cache for a page the visitor is likely to open next (call on hover or touch). */
export function prefetchApi(endpoint: string) {
  if (!CACHEABLE.test(endpoint)) return;
  const hit = readCache(endpoint);
  if (!hit || Date.now() - hit.t > FRESH_MS) void refresh(endpoint);
}

// Signed-in pages (pod owner portal): show the last answer at once and refresh it quietly.
// Kept per user in this tab only. Any write (post, put, patch, delete) clears it so a page
// never shows data from before the owner's own change.
const privateMem = new Map<string, { t: number; r: ApiResponse<any> }>();
const privateFlight = new Map<string, Promise<void>>();
const PRIVATE_FRESH_MS = 5_000;

function privateKey(endpoint: string) {
  const uid = useAuthStore.getState().user?.id || 'anon';
  return `po:${uid}:${endpoint}`;
}

export function clearPrivateCache() {
  privateMem.clear();
  if (typeof window === 'undefined') return;
  try {
    for (let i = sessionStorage.length - 1; i >= 0; i--) {
      const k = sessionStorage.key(i);
      if (k && k.startsWith('po:')) sessionStorage.removeItem(k);
    }
  } catch { /* ignore */ }
}

function readPrivate(key: string) {
  const m = privateMem.get(key);
  if (m) return m;
  if (typeof window === 'undefined') return undefined;
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return undefined;
    const v = JSON.parse(raw);
    privateMem.set(key, v);
    return v as { t: number; r: ApiResponse<any> };
  } catch { return undefined; }
}

/**
 * Read a signed-in page's data. A cached answer is returned at once and a quiet refresh runs behind it;
 * when the refresh brings different data a "private-refresh" event tells the page to read again.
 */
export async function getPrivate<T>(endpoint: string): Promise<ApiResponse<T>> {
  const key = privateKey(endpoint);
  const hit = readPrivate(key);
  const run = async () => {
    const r = await request<T>(endpoint, { method: 'GET' });
    if (r.data === undefined) return;
    const before = hit ? JSON.stringify(hit.r.data) : '';
    const v = { t: Date.now(), r };
    privateMem.set(key, v);
    try { sessionStorage.setItem(key, JSON.stringify(v)); } catch { /* ignore */ }
    if (hit && before !== JSON.stringify(r.data) && typeof window !== 'undefined') window.dispatchEvent(new Event('private-refresh'));
  };
  if (hit) {
    if (Date.now() - hit.t > PRIVATE_FRESH_MS && !privateFlight.has(key)) {
      const p = run().finally(() => privateFlight.delete(key));
      privateFlight.set(key, p);
    }
    return hit.r as ApiResponse<T>;
  }
  await run();
  return (readPrivate(key)?.r ?? (await request<T>(endpoint, { method: 'GET' }))) as ApiResponse<T>;
}

export const api = {
  get: <T>(endpoint: string) => cachedGet<T>(endpoint),
  
  post: <T>(endpoint: string, body: unknown) =>
    request<T>(endpoint, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  
  put: <T>(endpoint: string, body: unknown) =>
    request<T>(endpoint, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  
  patch: <T>(endpoint: string, body: unknown) =>
    request<T>(endpoint, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  
  delete: <T>(endpoint: string) => request<T>(endpoint, { method: 'DELETE' }),
};

// Auth API
export const authApi = {
  login: (email: string, password: string) =>
    api.post<{
      success: boolean;
      message: string;
      user: { id: string; phone: string; email: string | null; firstName: string | null; lastName: string | null; role: string; status: string };
      accessToken: string;
      refreshToken: string;
    }>('/api/v1/auth/login', { email, password }),
  sendOtp: (phone: string) => api.post<{ success: boolean; message: string; otp?: string }>('/api/v1/auth/send-otp', { phone }),
  verifyOtp: (phone: string, otp: string, name?: string, email?: string) =>
    api.post<{
      success: boolean;
      message: string;
      isNewUser: boolean;
      user: {
        id: string;
        phone: string;
        email: string | null;
        firstName: string | null;
        lastName: string | null;
        avatar: string | null;
        role: string;
        status: string;
      };
      accessToken: string;
      refreshToken: string;
    }>('/api/v1/auth/verify-otp', { phone, otp, name, email }),
  refreshToken: (refreshToken: string) =>
    api.post<{ success: boolean; accessToken: string }>('/api/v1/auth/refresh', { refreshToken }),
  getMe: () =>
    api.get<{
      success: boolean;
      user: {
        id: string;
        phone: string;
        email: string | null;
        firstName: string | null;
        lastName: string | null;
        avatar: string | null;
        role: string;
        status: string;
        city: string | null;
        state: string | null;
        phoneVerified: boolean;
        emailVerified: boolean;
        createdAt: string;
      };
    }>('/api/v1/auth/me'),
  updateProfile: (data: {
    firstName?: string;
    lastName?: string;
    email?: string;
    avatar?: string;
    city?: string;
    state?: string;
    address?: string;
    pincode?: string;
  }) => api.patch<{ success: boolean; message: string; user: unknown }>('/api/v1/auth/profile', data),
  logout: (refreshToken?: string) => api.post('/api/v1/auth/logout', { refreshToken }),
};

// Pods API
export const podsApi = {
  search: (params: {
    location?: string;
    lat?: number;
    lng?: number;
    date?: string;
    duration?: number;
  }) => {
    const query = new URLSearchParams(
      Object.entries(params)
        .filter(([, v]) => v !== undefined)
        .map(([k, v]) => [k, String(v)])
    ).toString();
    return api.get(`/api/v1/pods/search?${query}`);
  },
  getById: (id: string) => api.get(`/api/v1/pods/${id}`),
  getAvailability: (id: string, date: string) =>
    api.get(`/api/v1/pods/${id}/availability?date=${date}`),
};

// Bookings API
export const bookingsApi = {
  create: (data: {
    podId: string;
    startTime: string;
    duration: number;
  }) => api.post('/api/v1/bookings', data),
  getMyBookings: () => api.get('/api/v1/bookings/my'),
  getById: (id: string) => api.get(`/api/v1/bookings/${id}`),
  cancel: (id: string) => api.patch(`/api/v1/bookings/${id}/cancel`, {}),
};

export default api;
