'use client';

import { Suspense, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowRight, Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { SawaflixLoader } from '@/components/SawaflixLogo';
import { getStudioAccess } from '@/app/actions/studio';
import { createClient } from '@/utils/supabase/client';

const inputClass =
  'w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 shadow-2xs outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-900/10 disabled:opacity-60';

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
      <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.7Z" />
      <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24Z" />
      <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8l4-3.1Z" />
      <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9Z" />
    </svg>
  );
}

function StudioLoginContent() {
  const searchParams = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState<'password' | 'google' | 'redirecting' | null>(null);
  const [error, setError] = useState<string | null>(searchParams.get('error'));

  const supabase = createClient();

  const handleGoogle = async () => {
    setError(null);
    setBusy('google');
    const { error: oauthError } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback?next=/studio` },
    });
    if (oauthError) {
      setError(oauthError.message);
      setBusy(null);
    }
  };

  const handlePassword = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setBusy('password');
    const { error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setPassword('');
    if (signInError) {
      setError(
        /invalid login/i.test(signInError.message)
          ? 'Incorrect email or password. If you joined SawaFlix with Google, use Continue with Google.'
          : signInError.message,
      );
      setBusy(null);
      return;
    }

    const access = await getStudioAccess();
    if (access.organizations.length === 0) {
      await supabase.auth.signOut();
      setError(access.error || 'This account is not an active member of an approved organization.');
      setBusy(null);
      return;
    }
    setBusy('redirecting');
    window.location.assign('/studio');
  };

  return (
    <main className="relative flex min-h-screen w-full items-center justify-center overflow-hidden bg-[#F8F9FB] p-4 font-inter sm:p-6">
      <div className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full bg-red-100/50 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -right-32 h-96 w-96 rounded-full bg-slate-200/60 blur-3xl" />

      <section className="relative z-10 w-full max-w-md rounded-3xl border border-slate-200/90 bg-white p-7 text-left shadow-xl shadow-slate-200/50 sm:p-9">
        <header className="mb-6 text-center">
          <div className="mb-3 inline-flex rounded-2xl border border-slate-200/80 bg-slate-50 p-3 shadow-2xs">
            <Image src="/loaderLogo.png" alt="SawaFlix" width={40} height={40} priority className="h-10 w-10 object-contain" />
          </div>
          <h1 className="text-2xl font-extrabold tracking-normal text-slate-900">SawaFlix Studio</h1>
          <p className="mt-1 text-xs text-slate-500">For approved organizations and their teams</p>
        </header>

        {error && (
          <div role="alert" className="mb-5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-center text-xs font-medium text-rose-800">
            {error}
          </div>
        )}

        {busy === 'redirecting' ? (
          <div className="flex justify-center py-6">
            <SawaflixLoader size={40} text="Opening Studio…" />
          </div>
        ) : (
          <>
            <button
              type="button"
              onClick={handleGoogle}
              disabled={busy !== null}
              className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy === 'google' ? (
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-slate-700" />
              ) : (
                <GoogleMark />
              )}
              Continue with Google
            </button>

            <div className="my-5 flex items-center gap-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              <span className="h-px flex-1 bg-slate-200" />
              or
              <span className="h-px flex-1 bg-slate-200" />
            </div>

            <form onSubmit={handlePassword} className="space-y-4">
              <div>
                <label htmlFor="studio-email" className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Email address
                </label>
                <div className="relative">
                  <Mail size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    id="studio-email"
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    autoComplete="username email"
                    required
                    disabled={busy !== null}
                    placeholder="you@organization.com"
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="studio-password" className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Password
                </label>
                <div className="relative">
                  <Lock size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    id="studio-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    autoComplete="current-password"
                    required
                    disabled={busy !== null}
                    placeholder="Your SawaFlix password"
                    className={`${inputClass} pr-11`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(v => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 transition hover:text-slate-700"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={busy !== null}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busy === 'password' ? (
                  <>
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                    Signing in...
                  </>
                ) : (
                  <>
                    Sign in <ArrowRight size={15} />
                  </>
                )}
              </button>
            </form>
          </>
        )}

        <p className="mt-6 text-center text-[11px] text-slate-400">
          Use the same account you use on SawaFlix.{' '}
          <Link href="/login" className="font-semibold text-slate-500 hover:text-slate-800">
            Admin sign-in
          </Link>
        </p>
      </section>
    </main>
  );
}

export default function StudioLoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#F8F9FB]">
          <SawaflixLoader size={48} text="Loading sign-in..." />
        </div>
      }
    >
      <StudioLoginContent />
    </Suspense>
  );
}
