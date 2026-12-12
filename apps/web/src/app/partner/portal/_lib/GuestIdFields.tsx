'use client';

import type { GuestIdInput } from './pms-api';

export const ID_TYPE_OPTIONS = [
  { value: 'aadhaar', label: 'Aadhaar' },
  { value: 'passport', label: 'Passport' },
  { value: 'driving_licence', label: 'Driving licence' },
  { value: 'voter_id', label: 'Voter ID' },
  { value: 'pan', label: 'PAN card' },
  { value: 'other', label: 'Other government ID' },
];

export function guestIdProblem(g: GuestIdInput): string | null {
  if (!g.idType) return 'Choose an ID type';
  if (!/^[A-Za-z0-9]{4}$/.test(g.idLast4)) return 'Enter the last 4 characters of the ID number';
  if (g.nameOnId.trim().length < 2) return 'Enter the name as written on the ID';
  return null;
}

export default function GuestIdFields({ value, onChange }: { value: GuestIdInput; onChange: (v: GuestIdInput) => void }) {
  const input = 'w-full border border-gray-300 rounded-lg px-3 py-2 text-sm outline-none focus:border-primary-600';
  return (
    <div className="space-y-3">
      <label className="block text-sm text-slate-700">ID type
        <select className={input + ' mt-1'} value={value.idType} onChange={(e) => onChange({ ...value, idType: e.target.value })}>
          <option value="">Choose</option>
          {ID_TYPE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </label>
      <label className="block text-sm text-slate-700">Last 4 characters of the ID number
        <input className={input + ' mt-1'} maxLength={4} autoComplete="off" value={value.idLast4} onChange={(e) => onChange({ ...value, idLast4: e.target.value.replace(/[^A-Za-z0-9]/g, '') })} />
      </label>
      <label className="block text-sm text-slate-700">Name on the ID
        <input className={input + ' mt-1'} autoComplete="off" value={value.nameOnId} onChange={(e) => onChange({ ...value, nameOnId: e.target.value })} />
      </label>
      <p className="text-xs text-slate-500">Check the original ID in person. Only the type, last 4 characters and name are stored, never the full number or a photo.</p>
    </div>
  );
}
