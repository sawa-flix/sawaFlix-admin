'use server';

import { createAdminClient, createClient } from '@/utils/supabase/server';
import {
  isAdminUser,
  studioOrganizationsFor,
  studioRoleIn,
  type StudioMemberRole,
  type StudioOrganization,
} from '@/lib/studioAccess';

// Organization Studio server actions. Each one resolves the caller from the session cookie
// (never from an id sent by the browser) before touching the service client.

export interface StudioAccess {
  userId: string | null;
  email: string | null;
  isAdmin: boolean;
  organizations: StudioOrganization[];
  error?: string;
}

export interface StudioTeamMember {
  user_id: string;
  member_role: StudioMemberRole;
  status: 'active' | 'inactive';
  username: string | null;
  email: string | null;
  profile_image_url: string | null;
}

export interface StudioContentItem {
  id: string;
  title: string;
  category: string | null;
  content_type: string | null;
  visibility: string | null;
  created_at: string | null;
}

async function sessionUser() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return user;
}

export async function getStudioAccess(): Promise<StudioAccess> {
  try {
    const user = await sessionUser();
    if (!user) return { userId: null, email: null, isAdmin: false, organizations: [] };
    const [isAdmin, organizations] = await Promise.all([isAdminUser(user.id), studioOrganizationsFor(user.id)]);
    return { userId: user.id, email: user.email ?? null, isAdmin, organizations };
  } catch (err) {
    console.error('getStudioAccess failed:', err);
    return { userId: null, email: null, isAdmin: false, organizations: [], error: 'Unable to verify studio access.' };
  }
}

export async function listTeamMembers(organizationId: string): Promise<{ members: StudioTeamMember[]; error?: string }> {
  try {
    const user = await sessionUser();
    if (!user || !(await studioRoleIn(user.id, organizationId))) {
      return { members: [], error: 'You are not a member of this organization.' };
    }

    const admin = await createAdminClient();
    const { data: rows, error } = await admin
      .from('organization_members')
      .select('user_id, member_role, status, created_at')
      .eq('organization_id', organizationId)
      .order('created_at', { ascending: true });
    if (error) throw error;

    const ids = (rows ?? []).map(r => r.user_id);
    const { data: profiles } = ids.length
      ? await admin.from('users').select('id, username, email, profile_image_url').in('id', ids)
      : { data: [] };

    const order: Record<StudioMemberRole, number> = { owner: 0, manager: 1, editor: 2, viewer: 3 };
    const members = (rows ?? [])
      .map(r => {
        const p = (profiles ?? []).find(x => x.id === r.user_id);
        return {
          user_id: r.user_id,
          member_role: r.member_role as StudioMemberRole,
          status: r.status as 'active' | 'inactive',
          username: p?.username ?? null,
          email: p?.email ?? null,
          profile_image_url: p?.profile_image_url ?? null,
        };
      })
      .sort((a, b) => (a.status === b.status ? 0 : a.status === 'active' ? -1 : 1) || order[a.member_role] - order[b.member_role]);
    return { members };
  } catch (err) {
    console.error('listTeamMembers failed:', err);
    return { members: [], error: 'Unable to load team members.' };
  }
}

/** Owner-only lookup of a SawaFlix account by email, before adding it to the team. */
export async function findAccountByEmail(
  organizationId: string,
  email: string,
): Promise<{ account?: { id: string; username: string | null; email: string }; error?: string }> {
  try {
    const normalized = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) return { error: 'Enter a valid email address.' };

    const user = await sessionUser();
    if (!user || (await studioRoleIn(user.id, organizationId)) !== 'owner') {
      return { error: 'Only the organization owner can add team members.' };
    }

    const admin = await createAdminClient();
    const { data } = await admin.from('users').select('id, username, email').ilike('email', normalized.replace(/[\\%_]/g, '\\$&')).maybeSingle();
    if (!data) return { error: 'No SawaFlix account uses this email. Ask them to sign up on SawaFlix first.' };
    return { account: { id: data.id, username: data.username, email: data.email } };
  } catch (err) {
    console.error('findAccountByEmail failed:', err);
    return { error: 'Unable to look up this account.' };
  }
}

export async function listOrganizationContent(organizationId: string): Promise<{ items: StudioContentItem[]; error?: string }> {
  try {
    const user = await sessionUser();
    if (!user || !(await studioRoleIn(user.id, organizationId))) {
      return { items: [], error: 'You are not a member of this organization.' };
    }
    const admin = await createAdminClient();
    const { data, error } = await admin
      .from('contents')
      .select('id, title, category, content_type, visibility, created_at')
      .eq('organization_id', organizationId)
      .order('created_at', { ascending: false })
      .limit(8);
    if (error) throw error;
    return { items: (data ?? []) as StudioContentItem[] };
  } catch (err) {
    console.error('listOrganizationContent failed:', err);
    return { items: [], error: 'Unable to load published content.' };
  }
}
