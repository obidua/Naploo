// Investor app — minimal API client
import * as SecureStore from 'expo-secure-store';

const BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'https://api.naploo.com';

// Tokens live in the device keychain / keystore, not in plain storage.
export async function getToken(): Promise<string | null> {
  try { return await SecureStore.getItemAsync('access_token'); } catch { return null; }
}
export async function saveSession(accessToken: string, refreshToken: string, user: unknown) {
  await SecureStore.setItemAsync('access_token', accessToken);
  await SecureStore.setItemAsync('refresh_token', refreshToken);
  await SecureStore.setItemAsync('user', JSON.stringify(user));
}
export async function getUser(): Promise<any | null> {
  try { const u = await SecureStore.getItemAsync('user'); return u ? JSON.parse(u) : null; } catch { return null; }
}

// Refresh tokens are single use, so parallel 401s share one attempt.
let refreshing: Promise<boolean> | null = null;
function tryRefresh(): Promise<boolean> {
  if (!refreshing) refreshing = doRefresh().finally(() => { refreshing = null; });
  return refreshing;
}
async function doRefresh(): Promise<boolean> {
  try {
    const rt = await SecureStore.getItemAsync('refresh_token');
    if (!rt) return false;
    const r = await fetch(`${BASE_URL}/api/v1/auth/refresh`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refreshToken: rt }) });
    if (!r.ok) return false;
    const j: any = await r.json();
    if (!j.accessToken) return false;
    await SecureStore.setItemAsync('access_token', j.accessToken);
    if (j.refreshToken) await SecureStore.setItemAsync('refresh_token', j.refreshToken);
    return true;
  } catch { return false; }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<{ data?: T; error?: string }> {
  try {
    const token = await getToken();
    const headers: any = { 'Content-Type': 'application/json', ...(init.headers || {}) };
    if (token) headers['Authorization'] = `Bearer ${token}`;
    let r = await fetch(`${BASE_URL}${path}`, { ...init, headers });
    if (r.status === 401 && token && await tryRefresh()) {
      headers['Authorization'] = `Bearer ${await getToken()}`;
      r = await fetch(`${BASE_URL}${path}`, { ...init, headers });
    }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return { error: (j as any)?.message || `HTTP ${r.status}` };
    return { data: j as T };
  } catch (e: any) {
    return { error: e.message || 'Network error' };
  }
}

export const api = {
  // Auth
  sendOtp: (phone: string) => request<{ success: boolean }>('/api/v1/auth/send-otp', { method: 'POST', body: JSON.stringify({ phone }) }),
  verifyOtp: (phone: string, otp: string) =>
    request<{ success: boolean; user: any; accessToken: string; refreshToken: string }>(
      '/api/v1/auth/verify-otp', { method: 'POST', body: JSON.stringify({ phone, otp }) }
    ),

  // Investor profile
  me: () => request<{ enrolled: boolean; investor: any | null; investments: any[] }>('/api/v1/investors/me'),
  enroll: () => request<{ success: boolean; investor: any }>('/api/v1/investors/enroll', { method: 'POST', body: '{}' }),

  // Offers
  listOffers: () => request<{ offers: any[] }>('/api/v1/investors/offers'),
  getOffer: (id: string) => request<{ offer: any; myResponse: any | null }>(`/api/v1/investors/offers/${id}`),
  respondToOffer: (id: string, podSetsRequested: number, deliveryOption: string, notes?: string) =>
    request<{ success: boolean; response: any; totalAmount: number; message?: string }>(
      `/api/v1/investors/offers/${id}/respond`,
      { method: 'POST', body: JSON.stringify({ podSetsRequested, deliveryOption, notes }) }
    ),
  myOffers: () => request<{ responses: any[] }>('/api/v1/investors/my-offers'),

  // Investments + earnings
  earningsFor: (investmentId: string) => request<{ earnings: any[] }>(`/api/v1/investors/investments/${investmentId}/earnings`),
};

export function formatMoney(value: number | string): string {
  const n = typeof value === 'string' ? parseFloat(value) : value;
  if (isNaN(n)) return '—';
  if (Math.abs(n) >= 10000000) return `₹${(n / 10000000).toFixed(2)} Cr`;
  if (Math.abs(n) >= 100000) return `₹${(n / 100000).toFixed(2)} L`;
  return `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
}

export async function logout() {
  for (const k of ['access_token', 'refresh_token', 'user']) await SecureStore.deleteItemAsync(k).catch(() => {});
}
