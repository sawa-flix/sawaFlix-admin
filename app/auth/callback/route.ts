import { NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';
import { isAdminUser, studioOrganizationsFor } from '@/lib/studioAccess';

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const next = searchParams.get('next') ?? '/admin';
  const isStudio = next === '/studio' || next.startsWith('/studio/');
  const loginPath = isStudio ? '/studio/login' : '/login';

  if (code) {
    const supabase = await createClient();
    const { data: { session }, error } = await supabase.auth.exchangeCodeForSession(code);
    
    if (!error && session?.user) {
      // Admins may go anywhere. Organization Studio also admits active members of an approved organization.
      const allowed = await isAdminUser(session.user.id).then(async isAdmin =>
        isAdmin || (isStudio && (await studioOrganizationsFor(session.user.id)).length > 0),
      ).catch(() => false);

      if (!allowed) {
        await supabase.auth.signOut();
        const message = isStudio
          ? 'This account is not an active member of an approved organization.'
          : 'Access denied. Admin privileges required.';
        return NextResponse.redirect(`${origin}${loginPath}?error=${encodeURIComponent(message)}`);
      }

      const forwardUrl = next.startsWith('/') ? `${origin}${next}` : `${origin}/admin`;
      return NextResponse.redirect(forwardUrl);
    }
  }

  // Return the user to an error page or login with an error
  return NextResponse.redirect(`${origin}${loginPath}?error=${encodeURIComponent('Could not authenticate with Google.')}`);
}
