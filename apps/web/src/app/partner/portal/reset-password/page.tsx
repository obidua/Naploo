'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Loader2, KeyRound } from 'lucide-react';
import { api } from '@/lib/api';

export default function ResetPasswordPage() {
  const [step, setStep] = useState<'email' | 'code' | 'done'>('email');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  async function request(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError('');
    const r = await api.post<{ success: boolean; message?: string; otp?: string }>('/api/v1/auth/password/reset-request', { email: email.trim() });
    setBusy(false);
    if (!r.data?.success) { setError(r.error || r.data?.message || 'Could not send the code. Try again.'); return; }
    setInfo(r.data.otp ? `Test mode: your code is ${r.data.otp}.` : (r.data.message || 'Check your phone for the code.'));
    setStep('code');
  }

  async function reset(e: React.FormEvent) {
    e.preventDefault();
    if (pw !== pw2) { setError('The two passwords do not match'); return; }
    setBusy(true); setError('');
    const r = await api.post<{ success: boolean; message?: string }>('/api/v1/auth/password/reset', { email: email.trim(), otp: otp.trim(), newPassword: pw });
    setBusy(false);
    if (!r.data?.success) { setError(r.error || r.data?.message || 'Could not reset the password.'); return; }
    setStep('done');
  }

  const field = 'w-full px-3 py-3 border rounded-xl text-[15px]';
  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <div className="w-full max-w-md">
        <KeyRound className="w-8 h-8 text-primary-600 mb-3" />
        <h1 className="text-[28px] leading-tight">Reset your password</h1>
        {step === 'email' && (
          <form onSubmit={request} className="mt-5 space-y-4">
            <p className="text-[15px] text-slate-600">Enter your partner email. We send a code to the phone number saved on your account.</p>
            <label className="block"><span className="block text-sm font-bold mb-1.5">Email</span>
              <input type="email" className={field} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" required /></label>
            <button type="submit" disabled={busy} className="w-full px-5 py-3.5 rounded-xl bg-primary-600 text-white font-bold disabled:opacity-60">{busy ? <Loader2 className="w-4 h-4 animate-spin inline" /> : 'Send code'}</button>
          </form>
        )}
        {step === 'code' && (
          <form onSubmit={reset} className="mt-5 space-y-4">
            <p className="text-[15px] text-slate-600">{info} The code works for 10 minutes.</p>
            <label className="block"><span className="block text-sm font-bold mb-1.5">Code</span>
              <input className={field} inputMode="numeric" autoComplete="one-time-code" value={otp} onChange={(e) => setOtp(e.target.value)} required /></label>
            <label className="block"><span className="block text-sm font-bold mb-1.5">New password</span>
              <input type="password" className={field} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" minLength={10} required />
              <span className="text-[13px] text-slate-500">At least 10 characters, with a letter and a number.</span></label>
            <label className="block"><span className="block text-sm font-bold mb-1.5">Confirm new password</span>
              <input type="password" className={field} value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" required /></label>
            <button type="submit" disabled={busy} className="w-full px-5 py-3.5 rounded-xl bg-primary-600 text-white font-bold disabled:opacity-60">{busy ? <Loader2 className="w-4 h-4 animate-spin inline" /> : 'Set new password'}</button>
          </form>
        )}
        {step === 'done' && <p className="mt-5 text-[15px] text-slate-700">Password updated. You were signed out everywhere. <Link href="/partner/portal/login" className="font-bold underline">Sign in</Link></p>}
        {error && <p role="alert" className="mt-4 text-[14px] text-red-600">{error}</p>}
        {step !== 'done' && <p className="mt-6 text-sm"><Link href="/partner/portal/login" className="underline">Back to sign in</Link></p>}
      </div>
    </main>
  );
}
