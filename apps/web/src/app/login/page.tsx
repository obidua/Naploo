"use client";


import Link from 'next/link';
import { useState, useRef, useEffect } from 'react';
import {
  Phone, ArrowRight, CheckCircle, Loader2, ArrowLeft, Clock, KeyRound, ShieldCheck
} from 'lucide-react';
import { authApi } from '@/lib/api';
import { useAuthStore } from '@/store/auth';
import styles from './Auth.module.css';


export default function LoginPage() {
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [devOtp, setDevOtp] = useState('');
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [isLoading, setIsLoading] = useState(false);
  const [showResend, setShowResend] = useState(false);
  const [countdown, setCountdown] = useState(30);
  const otpInputs = useRef<(HTMLInputElement | null)[]>([]);
  const { setUser, setTokens } = useAuthStore();

  useEffect(() => {
    if (step === 'otp' && countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(timer);
    } else if (countdown === 0) {
      setShowResend(true);
    }
  }, [step, countdown]);

  const handlePhoneSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (phone.length >= 10) {
      setIsLoading(true);
      try {
        const result = await authApi.sendOtp(phone);
        if (result.data?.success) {
          // In dev mode, the OTP is returned in the response
          if (result.data.otp) {
            setDevOtp(result.data.otp);
          }
          setStep('otp');
          setCountdown(30);
          setShowResend(false);
        } else {
          setError(result.data?.message || result.error || 'Failed to send OTP');
        }
      } catch {
        setError('Network error. Please try again.');
      }
      setIsLoading(false);
    }
  };

  const handleOtpChange = (index: number, raw: string) => {
    // Accept a single typed digit, or several at once (paste / SMS autofill).
    const digits = raw.replace(/\D/g, '');
    const newOtp = [...otp];
    if (!digits) {
      newOtp[index] = '';
      setOtp(newOtp);
      return;
    }
    const chunk = digits.slice(0, 6 - index).split('');
    chunk.forEach((d, i) => { newOtp[index + i] = d; });
    setOtp(newOtp);
    otpInputs.current[Math.min(index + chunk.length, 5)]?.focus();
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      otpInputs.current[index - 1]?.focus();
    }
  };

  const handleOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const otpValue = otp.join('');
    setError('');
    if (otpValue.length === 6) {
      setIsLoading(true);
      try {
        const result = await authApi.verifyOtp(phone, otpValue);
        if (result.data?.success) {
          // Store auth state in Zustand
          const userData = result.data.user;
          setUser({
            id: userData.id,
            phone: userData.phone,
            firstName: userData.firstName || undefined,
            lastName: userData.lastName || undefined,
            email: userData.email || undefined,
            avatar: userData.avatar || undefined,
            role: userData.role,
            status: userData.status,
          });
          setTokens(result.data.accessToken, result.data.refreshToken);
          
          const next = new URLSearchParams(window.location.search).get('next');
          window.location.href = next && next.startsWith('/') && !next.startsWith('//') ? next : '/profile';
        } else {
          setError(result.data?.message || result.error || 'Invalid OTP');
        }
      } catch {
        setError('Network error. Please try again.');
      }
      setIsLoading(false);
    }
  };
  
  const handleResendOtp = async () => {
    setShowResend(false);
    setCountdown(30);
    setError('');
    try {
      const result = await authApi.sendOtp(phone);
      if (result.data?.otp) {
        setDevOtp(result.data.otp);
      }
    } catch {}
  };

  return (
    <div className={styles.page}>
      <div className={styles.formCol}>
        <header className={styles.top}>
          <Link href="/" className={styles.logo}>NAPLOO</Link>
          <Link href="/" className={styles.back}>
            <ArrowLeft size={18} /> Back to home
          </Link>
        </header>

        <div className={styles.center}>
          <div className={styles.card}>
            {step === 'phone' ? (
              <>
                <h1>Welcome back</h1>
                <p className={styles.sub}>Enter your mobile number and we will send you a code.</p>

                <form onSubmit={handlePhoneSubmit} noValidate>
                  <div className={styles.field}>
                    <label className={styles.label} htmlFor="login-phone">Mobile number</label>
                    <div className={styles.inputWrap}>
                      <span className={styles.prefix}><Phone size={18} /> +91</span>
                      <input
                        id="login-phone"
                        type="tel"
                        inputMode="numeric"
                        autoComplete="tel-national"
                        value={phone}
                        onChange={(e) => { setPhone(e.target.value.replace(/\D/g, '').slice(0, 10)); setError(''); }}
                        className={`${styles.input} ${styles.withPrefix}`}
                        placeholder="98765 43210"
                        aria-invalid={!!error}
                        aria-describedby={error ? 'login-error' : undefined}
                        required
                      />
                    </div>
                    {error && <p id="login-error" className={styles.error} role="alert">{error}</p>}
                  </div>

                  <button type="submit" disabled={phone.length < 10 || isLoading} className={styles.btn}>
                    {isLoading ? (
                      <><Loader2 size={20} className="animate-spin" /> Sending OTP...</>
                    ) : (
                      <>Continue <ArrowRight size={20} /></>
                    )}
                  </button>
                </form>

                <p className={styles.foot}>
                  Don&apos;t have an account? <Link href="/signup">Sign up</Link>
                </p>
              </>
            ) : (
              <>
                <button type="button" onClick={() => setStep('phone')} className={styles.backBtn}>
                  <ArrowLeft size={18} /> Back
                </button>

                <h1>Verify OTP</h1>
                <p className={styles.sub}>
                  Enter the 6-digit code sent to <strong>+91 {phone}</strong>
                </p>
                {devOtp && (
                  <p className={styles.dev}>
                    Dev Mode OTP: <strong>{devOtp}</strong>
                  </p>
                )}

                <form onSubmit={handleOtpSubmit}>
                  <div className={styles.field}>
                    <label className={styles.label} htmlFor="login-otp-0">Enter OTP</label>
                    <div className={styles.otpRow}>
                      {otp.map((digit, index) => (
                        <input
                          key={index}
                          id={`login-otp-${index}`}
                          ref={el => { otpInputs.current[index] = el; }}
                          type="text"
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          aria-label={`OTP digit ${index + 1}`}
                          value={digit}
                          onChange={(e) => handleOtpChange(index, e.target.value)}
                          onKeyDown={(e) => handleOtpKeyDown(index, e)}
                          className={styles.otp}
                          maxLength={6}
                        />
                      ))}
                    </div>
                    {error && <p className={styles.error} role="alert">{error}</p>}
                  </div>

                  <div className={styles.center16} style={{ margin: '0 0 14px' }}>
                    {showResend ? (
                      <button type="button" onClick={handleResendOtp} className={styles.link}>
                        Resend OTP
                      </button>
                    ) : (
                      <>Resend OTP in <strong>{countdown}s</strong></>
                    )}
                  </div>

                  <button type="submit" disabled={otp.join('').length < 6 || isLoading} className={styles.btn}>
                    {isLoading ? (
                      <><Loader2 size={20} className="animate-spin" /> Verifying...</>
                    ) : (
                      <>Verify and log in <CheckCircle size={20} /></>
                    )}
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      </div>

      <aside className={styles.photoCol} style={{ backgroundImage: "url('/images/naploo-lobby.webp')" }}>
        <div className={styles.benefits}>
          <h2>Rest on your own schedule</h2>
          <ul>
            <li><Clock size={22} /><div>Hourly stays<span>Book a pod for just the hours you need.</span></div></li>
            <li><KeyRound size={22} /><div>OTP check-in<span>Unlock your pod with a code, no queue at the desk.</span></div></li>
            <li><ShieldCheck size={22} /><div>Pay securely<span>Pay online through our payment partner.</span></div></li>
          </ul>
        </div>
      </aside>
    </div>
  );
}
