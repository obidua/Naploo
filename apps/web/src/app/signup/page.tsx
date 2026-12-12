"use client";


import Link from 'next/link';
import { useState, useRef, useEffect } from 'react';
import {
  Phone, ArrowRight, User, Mail, CheckCircle, Loader2, ArrowLeft, Check, Clock, KeyRound, ShieldCheck
} from 'lucide-react';
import { authApi } from '@/lib/api';
import { useAuthStore } from '@/store/auth';
import styles from '../login/Auth.module.css';

type Step = 'details' | 'phone' | 'otp';

export default function SignupPage() {
  const { setUser, setTokens } = useAuthStore();
  const [step, setStep] = useState<Step>('details');
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
  });
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [isLoading, setIsLoading] = useState(false);
  const [showResend, setShowResend] = useState(false);
  const [countdown, setCountdown] = useState(30);
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [error, setError] = useState('');
  const [devOtp, setDevOtp] = useState('');
  const otpInputs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    if (step === 'otp' && countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(timer);
    } else if (countdown === 0) {
      setShowResend(true);
    }
  }, [step, countdown]);

  const handleDetailsSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (formData.name && formData.email && agreedToTerms) {
      setStep('phone');
    }
  };

  const handlePhoneSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (formData.phone.length >= 10) {
      setIsLoading(true);
      setError('');
      try {
        const res = await authApi.sendOtp(formData.phone);
        if (res.data?.success) {
          if (res.data.otp) setDevOtp(res.data.otp);
          setStep('otp');
          setCountdown(30);
          setShowResend(false);
        } else {
          setError(res.data?.message || res.error || 'Failed to send OTP');
        }
      } catch {
        setError('Network error. Please try again.');
      } finally {
        setIsLoading(false);
      }
    }
  };

  const handleResendOtp = async () => {
    setShowResend(false);
    setCountdown(30);
    setError('');
    try {
      const res = await authApi.sendOtp(formData.phone);
      if (res.data?.otp) setDevOtp(res.data.otp);
    } catch {}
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
    if (otp.join('').length === 6) {
      setIsLoading(true);
      setError('');
      try {
        const res = await authApi.verifyOtp(formData.phone, otp.join(''), formData.name, formData.email);
        if (res.data?.success) {
          const userData = res.data.user;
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
          setTokens(res.data.accessToken, res.data.refreshToken);
          window.location.href = '/';
        } else {
          setError(res.data?.message || res.error || 'Invalid OTP');
        }
      } catch {
        setError('Network error. Please try again.');
      } finally {
        setIsLoading(false);
      }
    }
  };

  const getStepNumber = () => {
    switch (step) {
      case 'details': return 1;
      case 'phone': return 2;
      case 'otp': return 3;
    }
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
            <ol className={styles.steps} style={{ listStyle: 'none', padding: 0, margin: '0 0 22px' }} aria-label="Sign up progress">
              {['Details', 'Phone', 'Verify'].map((label, index) => (
                <li
                  key={label}
                  className={`${styles.step} ${getStepNumber() >= index + 1 ? styles.stepOn : ''}`}
                  aria-current={getStepNumber() === index + 1 ? 'step' : undefined}
                >
                  {index + 1}. {label}
                </li>
              ))}
            </ol>

            {step === 'details' && (
              <>
                <h1>Create your account</h1>
                <p className={styles.sub}>Join Naploo to book pods by the hour.</p>

                <form onSubmit={handleDetailsSubmit}>
                  <div className={styles.field}>
                    <label className={styles.label} htmlFor="su-name">Full name</label>
                    <div className={styles.inputWrap}>
                      <User size={20} className={styles.icon} />
                      <input
                        id="su-name"
                        type="text"
                        autoComplete="name"
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        className={`${styles.input} ${styles.withIcon}`}
                        placeholder="Enter your name"
                        required
                      />
                    </div>
                  </div>

                  <div className={styles.field}>
                    <label className={styles.label} htmlFor="su-email">Email address</label>
                    <div className={styles.inputWrap}>
                      <Mail size={20} className={styles.icon} />
                      <input
                        id="su-email"
                        type="email"
                        autoComplete="email"
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        className={`${styles.input} ${styles.withIcon}`}
                        placeholder="you@example.com"
                        required
                      />
                    </div>
                  </div>

                  <label className={styles.terms}>
                    <input
                      type="checkbox"
                      checked={agreedToTerms}
                      onChange={(e) => setAgreedToTerms(e.target.checked)}
                      className={styles.check}
                    />
                    <span className={`${styles.box} ${agreedToTerms ? styles.boxOn : ''}`} aria-hidden="true">
                      {agreedToTerms && <Check size={18} />}
                    </span>
                    <span>
                      I agree to the <Link href="/terms">Terms of Service</Link> and{' '}
                      <Link href="/privacy">Privacy Policy</Link>
                    </span>
                  </label>

                  <button type="submit" disabled={!formData.name || !formData.email || !agreedToTerms} className={styles.btn}>
                    Continue <ArrowRight size={20} />
                  </button>
                </form>

                <p className={styles.foot}>
                  Already have an account? <Link href="/login">Log in</Link>
                </p>
              </>
            )}

            {step === 'phone' && (
              <>
                <button type="button" onClick={() => setStep('details')} className={styles.backBtn}>
                  <ArrowLeft size={18} /> Back
                </button>

                <h1>Your mobile number</h1>
                <p className={styles.sub}>We will send you a verification code.</p>

                <form onSubmit={handlePhoneSubmit}>
                  <div className={styles.field}>
                    <label className={styles.label} htmlFor="su-phone">Mobile number</label>
                    <div className={styles.inputWrap}>
                      <span className={styles.prefix}><Phone size={18} /> +91</span>
                      <input
                        id="su-phone"
                        type="tel"
                        inputMode="numeric"
                        autoComplete="tel-national"
                        value={formData.phone}
                        onChange={(e) => setFormData({ ...formData, phone: e.target.value.replace(/\D/g, '').slice(0, 10) })}
                        className={`${styles.input} ${styles.withPrefix}`}
                        placeholder="98765 43210"
                        aria-invalid={!!error}
                        aria-describedby={error ? 'su-error' : undefined}
                        required
                      />
                    </div>
                    {error && <p id="su-error" className={styles.error} role="alert">{error}</p>}
                  </div>

                  <button type="submit" disabled={formData.phone.length < 10 || isLoading} className={styles.btn}>
                    {isLoading ? (
                      <><Loader2 size={20} className="animate-spin" /> Sending OTP...</>
                    ) : (
                      <>Send OTP <ArrowRight size={20} /></>
                    )}
                  </button>
                </form>
              </>
            )}

            {step === 'otp' && (
              <>
                <button type="button" onClick={() => setStep('phone')} className={styles.backBtn}>
                  <ArrowLeft size={18} /> Back
                </button>

                <h1>Verify OTP</h1>
                <p className={styles.sub}>
                  Enter the 6-digit code sent to <strong>+91 {formData.phone}</strong>
                </p>
                {devOtp && (
                  <p className={styles.dev}>
                    Dev Mode OTP: <strong>{devOtp}</strong>
                  </p>
                )}

                <form onSubmit={handleOtpSubmit}>
                  <div className={styles.field}>
                    <label className={styles.label} htmlFor="su-otp-0">Enter OTP</label>
                    <div className={styles.otpRow}>
                      {otp.map((digit, index) => (
                        <input
                          key={index}
                          id={`su-otp-${index}`}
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
                      <><Loader2 size={20} className="animate-spin" /> Creating account...</>
                    ) : (
                      <>Create account <CheckCircle size={20} /></>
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
          <h2>Why join Naploo</h2>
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
