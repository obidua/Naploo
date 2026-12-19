import { useEffect } from 'react';
import { api, getPrivate } from '@/lib/api';

/** Run a page's loader again when a quiet background refresh brings newer data. */
export function useRefreshOn(load: () => void) {
  useEffect(() => {
    const h = () => load();
    window.addEventListener('private-refresh', h);
    return () => window.removeEventListener('private-refresh', h);
  }, [load]);
}

export interface Investor {
  id: string;
  userId: string;
  status: 'pending' | 'kyc_pending' | 'approved' | 'active' | 'suspended' | 'blocked';
  totalInvested: string;
  totalEarned: string;
  totalPodSets: number;
  approvedAt?: string;
  createdAt: string;
}

export interface Investment {
  id: string;
  investorId: string;
  podSetId?: string;
  invoiceNumber: string;
  podSetCount: number;
  pricePerSet: string;
  gstAmount: string;
  totalAmount: string;
  deliveryOption: 'doorstep' | 'leaseback';
  guaranteeAmount: string;
  earnedSoFar: string;
  guaranteeReached: boolean;
  status: 'pending' | 'active' | 'completed' | 'refunded';
  contractStartDate?: string;
  contractEndDate?: string;
  createdAt: string;
}

export interface InvestorBank { holderName: string; bankName: string; ifsc: string; accountMasked: string; verified: boolean }
export interface InvestorPayout {
  id: string; amount: string; tds_deducted: string; net_amount: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  transfer_id: string | null; processed_at: string | null; failure_reason: string | null;
  period_start: string | null; period_end: string | null; created_at: string;
}

export const investorApi = {
  bank: () => getPrivate<{ success: boolean; account: InvestorBank | null }>('/api/v1/investors/bank-account'),
  saveBank: (input: { holderName: string; bankName: string; ifsc: string; accountNumber: string; confirmAccountNumber: string }) =>
    api.put<{ success: boolean; message?: string }>('/api/v1/investors/bank-account', input),
  payouts: () => getPrivate<{ success: boolean; summary: { earned: number; notYetSettled: number; inProcess: number; paid: number }; payouts: InvestorPayout[] }>('/api/v1/investors/payouts'),

  // Status + my profile
  me: () => getPrivate<{ success: boolean; enrolled: boolean; investor: Investor | null; investments: Investment[] }>('/api/v1/investors/me'),

  // Enroll as investor
  enroll: () => api.post<{ success: boolean; investor: Investor; alreadyEnrolled?: boolean }>('/api/v1/investors/enroll', {}),

  // Create a new investment (claim pod sets)
  invest: (input: { podSetCount?: number; podSetId?: string; deliveryOption?: 'doorstep' | 'leaseback' }) =>
    api.post<{ success: boolean; investment: Investment }>('/api/v1/investors/invest', input),

  // Earnings for an investment
  earningsFor: (investmentId: string) =>
    getPrivate<{ success: boolean; count: number; earnings: any[] }>(`/api/v1/investors/investments/${investmentId}/earnings`),
};

export function formatMoney(value: number | string): string {
  const n = typeof value === 'string' ? parseFloat(value) : value;
  if (isNaN(n)) return '—';
  if (Math.abs(n) >= 10000000) return `₹${(n / 10000000).toFixed(2)} Cr`;
  if (Math.abs(n) >= 100000) return `₹${(n / 100000).toFixed(2)} L`;
  return `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
}
