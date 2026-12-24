import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';

export const ADMIN_2FA_COOKIE = 'sawaflix_admin_2fa';
const SESSION_TTL_SECONDS = 12 * 60 * 60; // must match adminOtp.service.ts's SESSION_TTL_SECONDS

// Stores the backend-issued 2FA session token as an httpOnly cookie on this
// app's own origin. The token itself was already validated by the backend
// (it's only returned after a correct OTP) — this route just persists it so
// middleware can check it on subsequent requests without re-asking for a code.
export async function POST(req: Request) {
  const { token } = await req.json().catch(() => ({ token: undefined }));
  if (typeof token !== 'string' || token.length < 32) {
    return NextResponse.json({ error: 'Invalid session token' }, { status: 400 });
  }

  const cookieStore = await cookies();
  cookieStore.set(ADMIN_2FA_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  });

  return NextResponse.json({ success: true });
}
