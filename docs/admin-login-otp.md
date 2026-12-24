# Admin Login — Email OTP (Frontend)

## What this is

After a successful Supabase sign-in (password or Google) **and** an admin
role check, the admin can no longer reach `/admin/**` directly — every
login now requires entering a 6-digit code sent to their email first. See
`sawaflix-admin-backend/docs/admin-login-otp.md` for why and for the
backend endpoints this calls.

## Flow

1. **Password path** (`app/login/page.tsx`): `handleFormSubmit` signs in,
   checks the role via `checkAdminRole`, then — instead of redirecting —
   calls `requestOtp()` and switches to the `step === 'otp'` UI.
2. **Google path** (`app/auth/callback/route.ts`, unchanged): redirects to
   `/admin` after role check, same as before. Middleware (below) catches
   this and bounces it to `/login?otpRequired=1`.
3. **Middleware** (`utils/supabase/middleware.ts`): after confirming a
   Supabase user exists, it also calls the backend's
   `/api/admin/auth/otp/session-check` with the `sawaflix_admin_2fa` cookie.
   No cookie, or the backend says it's invalid → redirect to
   `/login?otpRequired=1`, preserving any Supabase cookie refresh via the
   existing `redirectWithCookies` helper.
4. **Login page picks up `?otpRequired=1`**: the Supabase session already
   exists from step 1 or 2 — it skips straight to the OTP step and
   auto-requests a code, so the admin never re-enters a password just
   because the 2FA cookie expired or was never set.
5. **Verify** (`handleVerifyOtp`): posts the code to the backend; on
   success, POSTs the returned `sessionToken` to this app's own
   `app/api/2fa/set/route.ts`, which sets it as an **httpOnly** cookie on
   this app's own origin (`sawaflix_admin_2fa`, 12h, `secure` in
   production). Only then does it redirect to `/admin`.
6. **Sign-out** (`AdminHeader.tsx`, `AdminSidebar.tsx`): now also calls
   `app/api/2fa/clear/route.ts`, which tells the backend to invalidate the
   session token server-side before clearing the local cookie — a token
   that's been signed out can't be replayed.

## Why the token lives in an httpOnly cookie, not localStorage

The backend's `sessionToken` is a bearer credential for "this browser
passed 2FA" — if it were readable from JS (`localStorage`, a non-httpOnly
cookie), any XSS on this app would be able to steal it. `httpOnly` keeps it
invisible to page scripts; only this app's own server-side code (the Route
Handlers, and the middleware's `fetch` to the backend) ever touches it.

## Why middleware calls the backend instead of just checking cookie presence

The cookie only proves *this browser once had a valid token* — it says
nothing about whether that token has since been invalidated (sign-out,
backend restart clearing Redis, etc.). Calling `/session-check` on every
request is a real network hop per navigation, but it's the only way this
stays revocable. If that becomes a latency problem at scale, the fallback
is a short in-memory cache in middleware keyed by token (accepting a few
seconds of staleness) — not removing the check.

## Known test blocker

Same as the backend: Upstash Redis is at its request quota for this
billing period, so `requestOtp`/`verifyOtp`/`session-check` all fail
server-side right now. The UI flow (credential → OTP screen →
resend/cooldown → error states) was verified by code review and a clean
TypeScript build, not by a live click-through, since no code can actually
be requested until Redis capacity is restored.
