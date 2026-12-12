'use client';

import { useEffect, useState } from 'react';
import { Loader2, Save, Sparkles, CheckCircle2 } from 'lucide-react';
import PortalShell, { ErrorBanner } from '../_lib/PortalShell';
import { pmsApi, type PartnerConfig } from '../_lib/pms-api';
import { getMyHotel, updateMyHotel, type PropertyProfile } from '../_lib/api';
import { cn } from '@/lib/utils';
import { api } from '@/lib/api';

const TIER_OPTIONS = [
  { value: 'pod_hotel', label: 'Pod Hotel', desc: 'Sleep pod chain' },
  { value: 'homestay', label: 'Homestay', desc: 'Family-run, 5-15 rooms' },
  { value: 'hostel', label: 'Hostel', desc: 'Bed-level inventory, dorms' },
  { value: 'budget_1_star', label: '1-star Budget', desc: '15-40 rooms, basic amenities' },
  { value: 'mid_2_star', label: '2-star Mid', desc: '20-50 rooms, breakfast' },
  { value: 'standard_3_star', label: '3-star Standard', desc: '40-80 rooms, restaurant' },
  { value: 'premium_4_star', label: '4-star Premium', desc: '80-200 rooms, multi-outlet' },
  { value: 'luxury_5_star', label: '5-star Luxury', desc: '200+ rooms, full hierarchy' },
  { value: 'service_apartment', label: 'Service Apartment', desc: 'Long-stay units' },
];

const MODULES = [
  { key: 'walk_in', label: 'Walk-in booking', desc: 'Front-desk creates bookings', always: true },
  { key: 'folio_billing', label: 'Folio & billing', desc: 'Charges + payments + invoices', always: true },
  { key: 'online_bookings', label: 'Online bookings', desc: 'Customer app + naploo.com', always: true },
  { key: 'housekeeping', label: 'Housekeeping', desc: 'Room status board' },
  { key: 'extra_services', label: 'Extras & services', desc: 'Laundry, taxi, breakfast, etc.' },
  { key: 'fnb_pos', label: 'F&B POS', desc: 'Restaurant orders, charge-to-room' },
  { key: 'multi_outlet', label: 'Multi-outlet', desc: 'Bar, spa, multiple restaurants' },
  { key: 'spa_services', label: 'Spa', desc: 'Spa treatments + folio billing' },
  { key: 'corporate_rates', label: 'Corporate rates', desc: 'Different rate plans per channel' },
  { key: 'advanced_reports', label: 'Advanced reports', desc: 'Occupancy, ARR, tax filing' },
  { key: 'loyalty', label: 'Loyalty', desc: 'Guest reward points' },
  { key: 'concierge', label: 'Concierge', desc: 'Tours, taxi bookings, recommendations' },
  { key: 'channel_manager', label: 'Channel Manager', desc: 'Sync to OTAs (Phase 2)', disabled: true },
];

const PROFILE_FIELDS: { key: keyof PropertyProfile; label: string; hint?: string; wide?: boolean; area?: boolean }[] = [
  { key: 'businessName', label: 'Property name', hint: 'Shown on search results and your property page', wide: true },
  { key: 'description', label: 'About your property', hint: 'Two or three lines on location, what guests get and how to reach you', wide: true, area: true },
  { key: 'address', label: 'Street address', wide: true },
  { key: 'city', label: 'City' },
  { key: 'state', label: 'State' },
  { key: 'pincode', label: 'Pincode', hint: '6 digits' },
  { key: 'contactPerson', label: 'Contact person' },
  { key: 'contactPhone', label: 'Contact phone' },
  { key: 'contactEmail', label: 'Contact email' },
];

function ProfileCard() {
  const [form, setForm] = useState<PropertyProfile>({});
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    getMyHotel().then((h: any) => {
      if (h) {
        setForm({
          businessName: h.businessName || '', description: h.description || '', address: h.address || '',
          city: h.city || '', state: h.state || '', pincode: h.pincode || '',
          contactPerson: h.contactPerson || '', contactPhone: h.contactPhone || '', contactEmail: h.contactEmail || '',
        });
      }
      setLoaded(true);
    });
  }, []);

  async function save() {
    setSaving(true);
    setMsg(null);
    const res = await updateMyHotel(form);
    setSaving(false);
    if (res.error || !res.data?.success) {
      setMsg({ ok: false, text: res.error || res.data?.message || 'Could not save your property details.' });
      return;
    }
    setMsg({ ok: true, text: 'Property details saved. Guests see the update straight away.' });
  }

  if (!loaded) return null;
  return (
    <section className="bg-white border border-gray-200 rounded-2xl p-5">
      <h2 className="text-base font-semibold text-slate-900 mb-1">Property profile</h2>
      <p className="text-[14px] text-[color:var(--pp-muted)] mb-4">This is what guests see when they find and book your property.</p>
      <div className="grid sm:grid-cols-3 gap-3">
        {PROFILE_FIELDS.map((f) => (
          <label key={f.key} className={cn('block', f.wide && 'sm:col-span-3')}>
            <span className="block text-[13px] font-medium text-slate-700 mb-1">{f.label}</span>
            {f.area ? (
              <textarea rows={3} value={(form[f.key] as string) || ''} onChange={(e) => setForm({ ...form, [f.key]: e.target.value })} className="w-full border border-gray-300 rounded-xl px-3 py-2.5 text-[15px]" />
            ) : (
              <input value={(form[f.key] as string) || ''} onChange={(e) => setForm({ ...form, [f.key]: e.target.value })} className="w-full border border-gray-300 rounded-xl px-3 py-2.5 text-[15px] min-h-[44px]" />
            )}
            {f.hint && <span className="block text-[12px] text-[color:var(--pp-muted)] mt-1">{f.hint}</span>}
          </label>
        ))}
      </div>
      <div className="flex items-center gap-3 mt-4">
        <button onClick={save} disabled={saving} className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl bg-primary-600 text-white text-[15px] font-semibold disabled:opacity-60">
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Save property details
        </button>
        {msg && <span className={cn('text-[14px]', msg.ok ? 'text-emerald-700' : 'text-red-600')}>{msg.text}</span>}
      </div>
    </section>
  );
}

function PasswordCard() {
  const [cur, setCur] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (pw !== pw2) { setMsg({ ok: false, text: 'The two passwords do not match' }); return; }
    setBusy(true); setMsg(null);
    const r = await api.post<{ success: boolean; message?: string }>('/api/v1/auth/password/change', { currentPassword: cur || undefined, newPassword: pw });
    setBusy(false);
    if (r.data?.success) { setMsg({ ok: true, text: r.data.message || 'Saved' }); setCur(''); setPw(''); setPw2(''); }
    else setMsg({ ok: false, text: r.error || r.data?.message || 'Could not save the password' });
  }
  const f = 'w-full border border-gray-300 rounded-lg px-3 py-2 text-[15px]';
  return (
    <section className="bg-white border border-gray-200 rounded-2xl p-5">
      <h2 className="text-[17px] font-semibold text-slate-900 mb-1">Password</h2>
      <p className="text-[14px] text-slate-500 mb-3">Set or change the password you use with your email to sign in. Leave the current password empty if you have not set one yet.</p>
      <form onSubmit={save} className="grid sm:grid-cols-3 gap-3">
        <label className="text-[14px] text-slate-600">Current password<input type="password" autoComplete="current-password" className={f} value={cur} onChange={(e) => setCur(e.target.value)} /></label>
        <label className="text-[14px] text-slate-600">New password<input type="password" autoComplete="new-password" className={f} value={pw} onChange={(e) => setPw(e.target.value)} minLength={10} required /></label>
        <label className="text-[14px] text-slate-600">Confirm new password<input type="password" autoComplete="new-password" className={f} value={pw2} onChange={(e) => setPw2(e.target.value)} required /></label>
        <div className="sm:col-span-3"><button type="submit" disabled={busy} className="px-4 py-2 rounded-lg bg-teal-700 text-white text-[15px] disabled:opacity-60">{busy ? 'Saving' : 'Save password'}</button>
        <span className="ml-3 text-[13px] text-slate-500">At least 10 characters, with a letter and a number.</span></div>
      </form>
      {msg && <p role="alert" className={`mt-3 text-[14px] ${msg.ok ? 'text-emerald-700' : 'text-red-600'}`}>{msg.text}</p>}
    </section>
  );
}

export default function SettingsPage() {
  return (
    <PortalShell>
      <Body />
    </PortalShell>
  );
}

function Body() {
  const [config, setConfig] = useState<PartnerConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [savedMsg, setSavedMsg] = useState('');

  // Local edit state
  const [tier, setTier] = useState('');
  const [modules, setModules] = useState<Record<string, boolean>>({});
  const [checkInTime, setCheckInTime] = useState('14:00');
  const [tierAllowedModules, setTierAllowedModules] = useState<string[]>([]);
  const [checkOutTime, setCheckOutTime] = useState('11:00');

  useEffect(() => {
    fetch('/api/v1/pms/tiers', { credentials: 'include' })
      .then(r => r.json())
      .then(d => {
        if (d?.tiers && tier) {
          const td = d.tiers.find((t: any) => t.slug === tier);
          if (td) setTierAllowedModules(td.allowed_modules || []);
        }
      })
      .catch(() => {});
    pmsApi.getConfig().then((res) => {
      if (res.data) {
        setConfig(res.data);
        setTier(res.data.tier);
        // fetch tier-allowed modules
        fetch('/api/v1/pms/tiers', { credentials: 'include' })
          .then(r => r.json()).then(d => {
            const td = d?.tiers?.find((t: any) => t.slug === res.data!.tier);
            if (td) setTierAllowedModules(td.allowed_modules || []);
          }).catch(() => {});
        setModules(res.data.featuresEnabled?.modules || {});
        setCheckInTime((res.data.checkInTime || '14:00:00').slice(0, 5));
        setCheckOutTime((res.data.checkOutTime || '11:00:00').slice(0, 5));
      }
      setLoading(false);
    });
  }, []);

  async function save() {
    setSaving(true);
    setError('');
    setSavedMsg('');
    const newConfig = {
      ...config!.featuresEnabled,
      modules,
      wizard_completed: true,
    };
    const res = await pmsApi.updateConfig({
      tier,
      featuresEnabled: { ...newConfig, modules: Object.fromEntries(Object.entries(modules).filter(([k]) => tierAllowedModules.length === 0 || tierAllowedModules.includes(k) || MODULES.find(m => m.key === k)?.always)) } as any,
      checkInTime,
      checkOutTime,
    } as any);
    setSaving(false);
    if (!res.data?.success) {
      setError(res.error || 'Save failed');
      return;
    }
    setSavedMsg('Settings saved — sidebar will update next time you navigate.');
    setTimeout(() => setSavedMsg(''), 3000);
  }

  if (loading) {
    return (
      <div className="bg-white border border-gray-200 rounded-2xl p-10 text-center">
        <Loader2 className="w-6 h-6 animate-spin text-primary-600 mx-auto" />
      </div>
    );
  }
  if (!config) return <ErrorBanner message="Cannot load partner config" />;

  return (
    <div className="space-y-4">
      <div className="mb-1">
        <h1 className="text-[28px] leading-tight">Settings</h1>
        <p className="text-[15px] text-[color:var(--pp-muted)] mt-1">Your property details, tier and the modules you use.</p>
      </div>

      {error && <ErrorBanner message={error} />}
      {savedMsg && (
        <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 text-emerald-800 text-[15px] rounded-xl p-3">
          <CheckCircle2 className="w-4 h-4" /> {savedMsg}
        </div>
      )}

      <ProfileCard />
      <PasswordCard />

      {/* Property tier */}
      <section className="bg-white border border-gray-200 rounded-2xl p-5">
        <h2 className="text-base font-semibold text-slate-900 mb-3 flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-primary-600" /> Property tier
        </h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {TIER_OPTIONS.map((t) => (
            <button
              key={t.value}
              onClick={() => setTier(t.value)}
              className={cn(
                'text-left p-3 min-h-[56px] rounded-xl border transition-all',
                tier === t.value ? 'border-primary-500 bg-primary-50/50' : 'border-gray-200 hover:border-primary-200'
              )}
            >
              <div className="font-semibold text-slate-900 text-[15px]">{t.label}</div>
              <div className="text-[13px] text-slate-500 mt-0.5">{t.desc}</div>
            </button>
          ))}
        </div>
      </section>

      {/* Modules */}
      <section className="bg-white border border-gray-200 rounded-2xl p-5">
        <h2 className="text-base font-semibold text-slate-900 mb-1">Modules</h2>
        <p className="text-[13px] text-slate-500 mb-4">Toggle which features show in the sidebar. Disabled modules stay hidden.</p>
        <div className="grid sm:grid-cols-2 gap-2">
          {MODULES.map((m) => {
            const tierLocked = !m.always && tierAllowedModules.length > 0 && !tierAllowedModules.includes(m.key);
            const isDisabled = !!m.disabled || !!m.always || tierLocked;
            return (
              <label
                key={m.key}
                className={cn(
                  'flex items-start gap-3 p-3 rounded-xl border cursor-pointer',
                  modules[m.key] && !tierLocked && 'border-primary-300 bg-primary-50/30',
                  !modules[m.key] && 'border-gray-200',
                  (m.disabled || tierLocked) && 'opacity-50 cursor-not-allowed'
                )}
                title={tierLocked ? 'Upgrade your tier to enable this module' : undefined}
              >
                <input
                  type="checkbox"
                  checked={!!modules[m.key] && !tierLocked}
                  disabled={isDisabled}
                  onChange={(e) => setModules({ ...modules, [m.key]: e.target.checked })}
                  className="mt-1"
                />
                <div className="flex-1">
                  <div className="text-[15px] font-semibold text-slate-800 flex items-center gap-2 flex-wrap">
                    {m.label}
                    {m.always && <span className="text-[13px] bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded">Always on</span>}
                    {m.disabled && <span className="text-[13px] bg-slate-100 text-slate-500 px-2 py-0.5 rounded">Coming soon</span>}
                    {tierLocked && <span className="text-[13px] bg-amber-50 text-amber-700 px-2 py-0.5 rounded">Upgrade tier</span>}
                  </div>
                  <div className="text-[13px] text-slate-500 mt-0.5">{m.desc}</div>
                </div>
              </label>
            );
          })}
        </div>
      </section>

      {/* Times */}
      <section className="bg-white border border-gray-200 rounded-2xl p-5">
        <h2 className="text-base font-semibold text-slate-900 mb-3">Default times</h2>
        <div className="grid sm:grid-cols-2 gap-3">
          <Lbl label="Check-in time">
            <input type="time" value={checkInTime} onChange={(e) => setCheckInTime(e.target.value)} className="w-full text-[15px] min-h-[44px] border border-gray-200 rounded-lg px-3 py-2" />
          </Lbl>
          <Lbl label="Check-out time">
            <input type="time" value={checkOutTime} onChange={(e) => setCheckOutTime(e.target.value)} className="w-full text-[15px] min-h-[44px] border border-gray-200 rounded-lg px-3 py-2" />
          </Lbl>
        </div>
      </section>

      <button
        onClick={save}
        disabled={saving}
        className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[48px] w-full sm:w-auto rounded-xl bg-gradient-to-r from-primary-600 to-teal-600 text-white font-semibold shadow-md disabled:opacity-60"
      >
        {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Save settings
      </button>
    </div>
  );
}

function Lbl({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="block text-[13px] text-slate-600 font-semibold mb-1">{label}</span>
      {children}
    </label>
  );
}
