// Server-only module: imported by server actions and route handlers, never by client components.
import { createAdminClient } from '@/utils/supabase/server';

// Server-only helpers for Organization Studio access. Callers must pass a user id they
// resolved from the session themselves, never one supplied by the browser.

export type StudioMemberRole = 'owner' | 'manager' | 'editor' | 'viewer';

export interface StudioOrganization {
  id: string;
  legal_name: string;
  brand_name: string | null;
  organization_type: string | null;
  member_role: StudioMemberRole;
}

export const PUBLISHER_ROLES: StudioMemberRole[] = ['owner', 'manager', 'editor'];

export async function isAdminUser(userId: string): Promise<boolean> {
  const admin = await createAdminClient();
  const { data } = await admin.from('users').select('role').eq('id', userId).maybeSingle();
  const role = String(data?.role ?? '').trim().toLowerCase();
  return role === 'admin' || role === 'super_admin';
}

/** Approved organizations where the user has an active membership. */
export async function studioOrganizationsFor(userId: string): Promise<StudioOrganization[]> {
  const admin = await createAdminClient();
  const { data: memberships, error } = await admin
    .from('organization_members')
    .select('organization_id, member_role')
    .eq('user_id', userId)
    .eq('status', 'active');
  if (error) throw error;
  if (!memberships?.length) return [];

  const { data: orgs, error: orgError } = await admin
    .from('creator_organizations')
    .select('id, legal_name, brand_name, organization_type')
    .in('id', memberships.map(m => m.organization_id))
    .eq('status', 'approved')
    .eq('organization_role', 'creator_org')
    .order('legal_name');
  if (orgError) throw orgError;

  return (orgs ?? []).map(org => ({
    ...org,
    member_role: memberships.find(m => m.organization_id === org.id)!.member_role as StudioMemberRole,
  }));
}

/** The user's active role in one approved organization, or null. */
export async function studioRoleIn(userId: string, organizationId: string): Promise<StudioMemberRole | null> {
  const orgs = await studioOrganizationsFor(userId);
  return orgs.find(o => o.id === organizationId)?.member_role ?? null;
}
