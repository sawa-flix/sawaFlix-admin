'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useState, useEffect, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { createClient } from '@/utils/supabase/client';
import { getFriendlyError } from '@/utils/errorMessages';
import { checkAdminRole } from '@/app/actions/auth';
import { Mail, Lock, Eye, EyeOff, ShieldCheck, ArrowRight, KeyRound } from 'lucide-react';
import { SawaflixLoader } from '@/components/SawaflixLogo';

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
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);

  // --- Email OTP step (required for every admin login, every provider) ---
  const [step, setStep] = useState<'credentials' | 'otp'>('credentials');
  const [otpEmail, setOtpEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpError, setOtpError] = useState<string | null>(null);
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
  // session already exists from a prior login (password or Google) — go
  // straight to the OTP step instead of asking for credentials again.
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

  const handleVerifyOtp = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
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
        body: JSON.stringify({ code: otpCode }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok || !data?.sessionToken) {
        setOtpError(data?.error || 'Verification failed. Please try again.');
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

  const handleGoogleSignIn = async () => {
    setError(null);
    setSuccessMessage(null);
    setIsGoogleLoading(true);
    try {
      const redirectTo = `${window.location.origin}/auth/callback`;
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo,
          queryParams: {
            access_type: 'offline',
            prompt: 'consent',
          },
        },
      });

      if (oauthError) throw oauthError;
    } catch (err: any) {
      console.error('Google Sign In error:', err);
      setError(getFriendlyError(err));
      setIsGoogleLoading(false);
    }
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
        throw new Error('Access denied. Admin privileges required.');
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
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">SawaFlix Admin</h1>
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
                    Admin Email Address
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                      <Mail size={16} />
                    </div>
                    <input
                      type="email"
                      name="email"
                      placeholder="admin@sawaflix.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl text-slate-900 text-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400 transition-all shadow-2xs"
                      required
                      disabled={isLoading || isGoogleLoading}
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
                      disabled={isLoading || isGoogleLoading}
                      autoComplete="current-password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      disabled={isLoading || isGoogleLoading}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors p-1"
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                {/* Submit Button */}
                <button
                  type="submit"
                  disabled={isLoading || isGoogleLoading}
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

              {/* Divider */}
              <div className="relative my-4 flex items-center justify-center">
                <div className="border-t border-slate-200 w-full" />
                <span className="bg-white px-3 text-[11px] text-slate-400 uppercase font-semibold absolute">
                  Or
                </span>
              </div>

              {/* Google Button */}
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={isLoading || isGoogleLoading}
                className="w-full py-2.5 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 active:scale-[0.99] text-slate-700 font-semibold text-sm shadow-2xs transition-all flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isGoogleLoading ? (
                  <svg className="animate-spin h-4 w-4 text-slate-600" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                ) : (
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                    />
                  </svg>
                )}
                <span>Sign in with Google</span>
              </button>
            </div>
          )}

          {!isRedirecting && step === 'otp' && (
            <div className="space-y-4">
              <div className="text-center">
                <div className="inline-flex p-3 rounded-2xl bg-slate-50 border border-slate-200/80 mb-3">
                  <KeyRound size={22} className="text-slate-700" />
                </div>
                <p className="text-sm text-slate-600">
                  Enter the 6-digit code sent to{' '}
                  <strong className="text-slate-900">{otpEmail || email || 'your email'}</strong>
                </p>
              </div>

              {otpError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs font-medium text-center animate-in fade-in">
                  {otpError}
                </div>
              )}

              <form onSubmit={handleVerifyOtp} className="space-y-4">
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="\d{6}"
                  maxLength={6}
                  autoFocus
                  placeholder="000000"
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  className="w-full py-3 px-4 bg-white border border-slate-200 rounded-xl text-slate-900 text-center text-2xl font-bold tracking-[0.5em] placeholder-slate-300 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400 transition-all"
                  required
                  disabled={isVerifyingOtp}
                />

                <button
                  type="submit"
                  disabled={isVerifyingOtp || otpCode.length !== 6}
                  className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 active:scale-[0.99] text-white font-semibold text-sm shadow-xs transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isVerifyingOtp ? 'Verifying...' : 'Verify & Continue'}
                </button>
              </form>

              <div className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() => { setStep('credentials'); setOtpCode(''); setOtpError(null); }}
                  className="text-slate-500 hover:text-slate-700 cursor-pointer"
                >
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
