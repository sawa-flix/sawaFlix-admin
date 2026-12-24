import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { ADMIN_2FA_COOKIE } from '../set/route';

const ADMIN_BACKEND_URL = process.env.NEXT_PUBLIC_ADMIN_BACKEND_URL || process.env.NEXT_PUBLIC_BACKEND_URL || 'https://sawaflix-admin-backend.onrender.com';

// Called on sign-out: invalidates the token server-side (so it can't be
// replayed even if somehow captured) and removes the local cookie.
export async function POST() {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_2FA_COOKIE)?.value;

  if (token) {
    try {
      await fetch(`${ADMIN_BACKEND_URL}/api/admin/auth/otp/logout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      });
    } catch (err) {
      console.warn('[2fa/clear] Failed to invalidate session on backend:', err);
    }
  }

  cookieStore.delete(ADMIN_2FA_COOKIE);
  return NextResponse.json({ success: true });
}
