# Admin Login — Email OTP (Frontend)

## What this is

After a successful Supabase sign-in **and** an admin role check, the admin
can no longer reach `/admin/**` directly — every login requires entering a
6-digit code sent to their email first. See
`sawaflix-admin-backend/docs/admin-login-otp.md` for why and for the
backend endpoints this calls.

Google sign-in has been removed from the login UI (`handleGoogleSignIn`,
the Google button, and the provider divider are gone from
`app/login/page.tsx`). Password + email OTP is the only way in now. The
`/auth/callback` OAuth route is left in place but unreferenced, in case
Google sign-in is reintroduced later — if it ever is, nothing else needs
to change, since middleware enforces the OTP cookie on *every* non-login
route regardless of how the Supabase session was created.

The OTP entry itself is a 6-box digit input (`components/Admin/OtpInput.tsx`)
instead of a single text field: auto-advances per digit, supports
backspace/arrow navigation and full paste, and auto-submits once all 6
digits are filled — no separate "submit" tap needed on the happy path.

## Flow

1. **Password path** (`app/login/page.tsx`): `handleFormSubmit` signs in,
   checks the role via `checkAdminRole`, then — instead of redirecting —
   calls `requestOtp()` and switches to the `step === 'otp'` UI.
2. **Middleware** (`utils/supabase/middleware.ts`): after confirming a
   Supabase user exists, it also calls the backend's
   `/api/admin/auth/otp/session-check` with the `sawaflix_admin_2fa` cookie.
   No cookie, or the backend says it's invalid → redirect to
   `/login?otpRequired=1`, preserving any Supabase cookie refresh via the
   existing `redirectWithCookies` helper.
3. **Login page picks up `?otpRequired=1`**: the Supabase session already
   exists from step 1 — it skips straight to the OTP step and auto-requests
   a code, so the admin never re-enters a password just because the 2FA
   cookie expired or was never set.
4. **Verify** (`submitOtp`, called from the form submit and from
   `OtpInput`'s `onComplete`): posts the code to the backend; on success,
   POSTs the returned `sessionToken` to this app's own
   `app/api/2fa/set/route.ts`, which sets it as an **httpOnly** cookie on
   this app's own origin (`sawaflix_admin_2fa`, 12h, `secure` in
   production). Only then does it redirect to `/admin`. A `400` whose
   message matches "too many" locks the form (clears the code, blocks
   resubmission) until the admin taps "Resend code".
5. **Sign-out** (`AdminHeader.tsx`, `AdminSidebar.tsx`, and the
   non-admin-role path in `AdminLayoutWrapper.tsx`): calls
   `app/api/2fa/clear/route.ts`, which tells the backend to invalidate the
   session token server-side before clearing the local cookie — a token
   that's been signed out (or whose owner was demoted from admin) can't be
   replayed.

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

## Status: live-tested end to end

Clicked through against the real local backend: password login → real
Resend email → 6-box code entry (including paste and auto-submit) →
`/admin`. Resend cooldown, wrong-code, and lockout states were also
exercised manually. See `sawaflix-admin-backend/docs/admin-login-otp.md`
for the full list of backend-side cases covered, and for the note on the
Upstash quota issue that blocked testing before a fresh database's
credentials were swapped into the backend's `.env`.
