'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useState, useEffect, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { createClient } from '@/utils/supabase/client';
import { getFriendlyError } from '@/utils/errorMessages';
import { checkAdminRole } from '@/app/actions/auth';
import { Mail, Lock, Eye, EyeOff, ShieldCheck, ArrowRight, KeyRound, ChevronLeft } from 'lucide-react';
import { SawaflixLoader } from '@/components/SawaflixLogo';
import OtpInput from '@/components/Admin/OtpInput';

const supabase = createClient();

// Only this app's /api/2fa/set route needs these — session-check (used by
// middleware) and otp/request+verify (used below) talk to the admin backend
// directly, matching how the rest of this app calls it (see adminContentService.ts).
const ADMIN_API_URL = process.env.NEXT_PUBLIC_ADMIN_BACKEND_URL || process.env.NEXT_PUBLIC_BACKEND_URL || 'https://sawaflix-admin-backend.onrender.com';

function LoginContent() {
  const searchParams = useSearchParams();
  const urlError = searchParams.get('error');
  const otpRequiredParam = searchParams.get('otpRequired') === '1';
  const [error, setError] = useState<string | null>(urlError ? getFriendlyError(urlError) : null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isRedirecting, setIsRedirecting] = useState(false);

  // --- Email OTP step (required for every admin login, every provider) ---
  const [step, setStep] = useState<'credentials' | 'otp'>('credentials');
  const [otpEmail, setOtpEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpError, setOtpError] = useState<string | null>(null);
  const [isOtpLocked, setIsOtpLocked] = useState(false);
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const cooldownTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  const router = useRouter();

  const startResendCooldown = () => {
    setResendCooldown(30);
    if (cooldownTimer.current) clearInterval(cooldownTimer.current);
    cooldownTimer.current = setInterval(() => {
      setResendCooldown((prev) => {
        if (prev <= 1 && cooldownTimer.current) {
          clearInterval(cooldownTimer.current);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  useEffect(() => {
    return () => {
      if (cooldownTimer.current) clearInterval(cooldownTimer.current);
    };
  }, []);

  const requestOtp = async (): Promise<boolean> => {
    setOtpError(null);
    setIsOtpLocked(false);
    setOtpCode('');
    setIsSendingOtp(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;
      if (!token) {
        setError('Your session expired — please sign in again.');
        setStep('credentials');
        return false;
      }

      const res = await fetch(`${ADMIN_API_URL}/api/admin/auth/otp/request`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));

      if (res.status === 429) {
        // Already sent recently — not an error, just don't resend yet.
        startResendCooldown();
        return true;
      }
      if (!res.ok) {
        setOtpError(data?.error || 'Could not send verification code. Please try again.');
        return false;
      }

      setOtpEmail(data?.email || email);
      startResendCooldown();
      return true;
    } catch (err) {
      console.error('OTP request error:', err);
      setOtpError('Could not reach the verification service. Please try again.');
      return false;
    } finally {
      setIsSendingOtp(false);
    }
  };

  // Arrived here via middleware redirect (?otpRequired=1): the Supabase
  // session already exists from a prior password login — go straight to
  // the OTP step instead of asking for credentials again.
  useEffect(() => {
    if (!otpRequiredParam) return;
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) return; // no session at all — stay on credentials
      setStep('otp');
      await requestOtp();
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [otpRequiredParam]);

  const submitOtp = async (codeToVerify: string) => {
    if (isVerifyingOtp || isOtpLocked || codeToVerify.length !== 6) return;
    setOtpError(null);
    setIsVerifyingOtp(true);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;
      if (!token) {
        setError('Your session expired — please sign in again.');
        setStep('credentials');
        return;
      }

      const res = await fetch(`${ADMIN_API_URL}/api/admin/auth/otp/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ code: codeToVerify }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok || !data?.sessionToken) {
        setOtpError(data?.error || 'Verification failed. Please try again.');
        if (res.status === 400 && /too many/i.test(data?.error || '')) {
          setIsOtpLocked(true);
        }
        setOtpCode('');
        return;
      }

      // Persist the verified session as this app's own httpOnly cookie so
      // middleware can check it on every subsequent request.
      await fetch('/api/2fa/set', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: data.sessionToken }),
      });

      setSuccessMessage('Verified! Opening dashboard...');
      setIsRedirecting(true);
      setTimeout(() => {
        window.location.href = '/admin';
      }, 400);
    } catch (err) {
      console.error('OTP verify error:', err);
      setOtpError('Could not verify the code. Please try again.');
    } finally {
      setIsVerifyingOtp(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    await submitOtp(otpCode);
  };

  const handleFormSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);
    setIsLoading(true);
    setIsRedirecting(false);

    try {
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (signInError) throw signInError;

      const { role, error: roleError } = await checkAdminRole(data.user.id);
      if (roleError) {
        console.warn('Could not fetch role via Server Action, continuing anyway', roleError);
      }

      if (role !== 'admin') {
        await supabase.auth.signOut();
        throw new Error('Access denied. Creator privileges required.');
      }

      setSuccessMessage('Password verified — sending your verification code...');
      setStep('otp');
      await requestOtp();
      setIsLoading(false);

    } catch (err: any) {
      console.error('Login error:', err);
      setError(getFriendlyError(err));
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full relative flex items-center justify-center p-4 sm:p-6 bg-[#F8F9FB] font-inter overflow-hidden">
      {/* Soft Ambient Accents */}
      <div className="absolute -top-32 -left-32 w-96 h-96 rounded-full bg-red-100/50 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-32 -right-32 w-96 h-96 rounded-full bg-slate-200/60 blur-3xl pointer-events-none" />

      <div className="relative z-10 w-full max-w-md">
        <div className="bg-white border border-slate-200/90 rounded-3xl p-7 sm:p-9 shadow-xl shadow-slate-200/50 text-left">
          
          {/* Brand Logo & Title */}
          <div className="text-center mb-6">
            <div className="inline-flex p-3 rounded-2xl bg-slate-50 border border-slate-200/80 mb-3 shadow-2xs">
              <img 
                src="/loaderLogo.png" 
                alt="SawaFlix Logo" 
                className="w-10 h-10 object-contain" 
              />
            </div>
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">SawaFlix Creator</h1>
            <p className="text-xs text-slate-500 mt-1">Management & Verification Portal</p>
          </div>

          {/* Status Messages */}
          <div className="space-y-3 mb-5">
            {isRedirecting && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs font-semibold flex items-center justify-center gap-2 animate-in fade-in">
                <ShieldCheck size={16} className="text-emerald-600 animate-pulse" />
                <span>Redirecting to Dashboard...</span>
              </div>
            )}

            {successMessage && !isRedirecting && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs font-medium text-center animate-in fade-in">
                {successMessage}
              </div>
            )}

            {error && !isRedirecting && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs font-medium text-center animate-in fade-in">
                {error}
              </div>
            )}
          </div>

          {!isRedirecting && step === 'credentials' && (
            <div className="space-y-4">
              <form onSubmit={handleFormSubmit} className="space-y-4">
                {/* Email Field */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Creator Email Address
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                      <Mail size={16} />
                    </div>
                    <input
                      type="email"
                      name="email"
                      placeholder="creator@sawaflix.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl text-slate-900 text-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400 transition-all shadow-2xs"
                      required
                      disabled={isLoading}
                      autoComplete="username email"
                    />
                  </div>
                </div>

                {/* Password Field */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                      <Lock size={16} />
                    </div>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      name="password"
                      placeholder="••••••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full pl-10 pr-11 py-2.5 bg-white border border-slate-200 rounded-xl text-slate-900 text-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400 transition-all shadow-2xs"
                      required
                      disabled={isLoading}
                      autoComplete="current-password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      disabled={isLoading}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors p-1"
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                {/* Submit Button */}
                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 active:scale-[0.99] text-white font-semibold text-sm shadow-xs transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isLoading ? (
                    <div className="flex items-center gap-2">
                      <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      <span>Authenticating...</span>
                    </div>
                  ) : (
                    <>
                      <span>Sign In to Admin</span>
                      <ArrowRight size={15} />
                    </>
                  )}
                </button>
              </form>
            </div>
          )}

          {!isRedirecting && step === 'otp' && (
            <div className="space-y-5">
              {/* Step indicator */}
              <div className="flex items-center justify-center gap-1.5" aria-hidden="true">
                <span className="h-1.5 w-6 rounded-full bg-slate-300" />
                <span className="h-1.5 w-6 rounded-full bg-slate-900" />
              </div>

              <div className="text-center">
                <div className="inline-flex p-3 rounded-2xl bg-slate-50 border border-slate-200/80 mb-3">
                  <KeyRound size={22} className="text-slate-700" />
                </div>
                <h2 className="text-base font-bold text-slate-900 mb-1">Check your email</h2>
                <p className="text-sm text-slate-500">
                  Enter the 6-digit code sent to{' '}
                  <strong className="text-slate-700 font-semibold">{otpEmail || email || 'your email'}</strong>
                </p>
              </div>

              {otpError && (
                <div
                  role="alert"
                  aria-live="assertive"
                  className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs font-medium text-center animate-in fade-in"
                >
                  {otpError}
                </div>
              )}

              <form onSubmit={handleVerifyOtp} className="space-y-5">
                <OtpInput
                  value={otpCode}
                  onChange={(val) => { setOtpCode(val); if (otpError) setOtpError(null); }}
                  onComplete={(code) => submitOtp(code)}
                  disabled={isVerifyingOtp || isOtpLocked}
                  hasError={!!otpError}
                />

                <button
                  type="submit"
                  disabled={isVerifyingOtp || isOtpLocked || otpCode.length !== 6}
                  className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 active:scale-[0.99] text-white font-semibold text-sm shadow-xs transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isVerifyingOtp ? (
                    <span className="flex items-center gap-2">
                      <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      Verifying...
                    </span>
                  ) : (
                    'Verify & Continue'
                  )}
                </button>
              </form>

              <div className="flex items-center justify-between text-xs pt-1">
                <button
                  type="button"
                  onClick={() => { setStep('credentials'); setOtpCode(''); setOtpError(null); setIsOtpLocked(false); }}
                  className="flex items-center gap-1 text-slate-500 hover:text-slate-700 cursor-pointer"
                >
                  <ChevronLeft size={14} />
                  Use a different account
                </button>
                <button
                  type="button"
                  onClick={requestOtp}
                  disabled={isSendingOtp || resendCooldown > 0}
                  className="text-slate-700 font-semibold hover:text-slate-900 disabled:text-slate-300 cursor-pointer disabled:cursor-not-allowed"
                >
                  {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : isSendingOtp ? 'Sending...' : 'Resend code'}
                </button>
              </div>
            </div>
          )}

          <p className="text-[11px] text-slate-400 text-center mt-6">
            Authorized Personnel Only • SawaFlix Media Network
          </p>
        </div>
      </div>
    </div>
  );
}

export default function LoginClient() {
  return (
    <Suspense fallback={
      <div className="min-h-screen w-full bg-[#F8F9FB] flex items-center justify-center">
        <SawaflixLoader size={48} text="Loading login..." />
      </div>
    }>
      <LoginContent />
    </Suspense>
  );
}
