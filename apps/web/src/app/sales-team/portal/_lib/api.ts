import { useEffect, useState } from 'react';
import { api } from '@/lib/api';

export type TeamRole = 'executive' | 'coordinator' | 'leader';
export const ROLE_LABEL: Record<TeamRole, string> = { executive: 'Field executive', coordinator: 'Coordinator', leader: 'Team leader' };

export interface TeamMe {
  member: { id: string; name: string; role: TeamRole; active: boolean; joinedAt: string; leftAt: string | null; parentName: string | null } | null;
  rates: { hardware: number; tail: number; tailMonths: number };
  totals: { accrued: number; paid: number; hardware: number; tail: number };
  entries: { id: string; kind: string; ref: string | null; base_amount: string; percent: string; amount: string; status: string; created_at: string }[];
  downline: { id: string; name: string; role: TeamRole; parent_id: string; active: boolean; pod_sets_sold: number }[];
  podSets: { id: string; set_number: string; sold_at: string | null; sold_via_distributor: boolean; sold_by: string; bookings: number }[];
  bank: { holderName: string; bankName: string; ifsc: string; accountMasked: string; verified: boolean } | null;
  payouts: { id: string; amount: string; tds_deducted: string; net_amount: string; status: string; transfer_id: string | null; processed_at: string | null; failure_reason: string | null; period_end: string; created_at: string }[];
}

export const money = (n: number | string) => '₹' + Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 });

export function useTeamMe() {
  const [data, setData] = useState<TeamMe | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    (async () => {
      const r = await api.get<TeamMe & { success: boolean }>('/api/v1/investors/team/me');
      setLoading(false);
      if (!r.data) { setError(r.error || 'Could not load'); return; }
      setData(r.data);
    })();
  }, []);
  return { data, loading, error };
}
