'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Image from 'next/image';
import { Loader2, Search, ShieldCheck, UserPlus, Users } from 'lucide-react';
import { findAccountByEmail, listTeamMembers, type StudioTeamMember } from '@/app/actions/studio';
import type { StudioMemberRole } from '@/lib/studioAccess';
import { ROLE_LABELS, organizationName, useStudio } from '@/components/Studio/StudioShell';
import {
  Field,
  Notice,
  PageHeader,
  Pill,
  SectionCard,
  inputClass,
  primaryButtonClass,
  secondaryButtonClass,
  studioApi,
} from '@/components/Studio/ui';

type AssignableRole = Exclude<StudioMemberRole, 'owner'>;

const ROLE_DESCRIPTIONS: { role: StudioMemberRole; text: string }[] = [
  { role: 'owner', text: 'Publishes content and manages the team. Set when the organization is approved.' },
  { role: 'manager', text: 'Publishes content for the organization.' },
  { role: 'editor', text: 'Publishes content for the organization.' },
  { role: 'viewer', text: 'Can open the Studio and see the team, but cannot publish.' },
];

const ASSIGNABLE: AssignableRole[] = ['manager', 'editor', 'viewer'];

function Avatar({ member }: { member: Pick<StudioTeamMember, 'username' | 'email' | 'profile_image_url'> }) {
  const initial = (member.username || member.email || '?').charAt(0).toUpperCase();
  return (
    <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-full border border-slate-200 bg-slate-800 shadow-xs">
      {member.profile_image_url ? (
        <Image src={member.profile_image_url} alt="" fill className="object-cover" unoptimized />
      ) : (
        <span className="flex h-full w-full items-center justify-center text-xs font-bold text-white">{initial}</span>
      )}
    </div>
  );
}

export default function StudioTeamPage() {
  const { access, organization, isOwner } = useStudio();
  const [members, setMembers] = useState<StudioTeamMember[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; message: string } | null>(null);

  // Add member
  const [email, setEmail] = useState('');
  const [newRole, setNewRole] = useState<AssignableRole>('editor');
  const [found, setFound] = useState<{ id: string; username: string | null; email: string } | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookingUp, setLookingUp] = useState(false);
  const [adding, setAdding] = useState(false);

  const load = useCallback(async () => {
    const result = await listTeamMembers(organization.id);
    setMembers(result.members);
    setLoadError(result.error ?? null);
  }, [organization.id]);

  useEffect(() => {
    load();
  }, [load]);

  const saveMember = async (userId: string, role: AssignableRole, status: 'active' | 'inactive') => {
    await studioApi(`/api/organizations/${organization.id}/members`, {
      method: 'PUT',
      body: { user_id: userId, member_role: role, status },
    });
  };

  const updateMember = async (member: StudioTeamMember, changes: { role?: AssignableRole; status?: 'active' | 'inactive' }) => {
    setFeedback(null);
    setSavingId(member.user_id);
    try {
      const role = changes.role ?? (member.member_role as AssignableRole);
      const status = changes.status ?? member.status;
      await saveMember(member.user_id, role, status);
      const name = member.username || member.email || 'Member';
      setFeedback({
        tone: 'success',
        message: changes.status
          ? `${name} was ${status === 'active' ? 'reactivated' : 'deactivated'}.`
          : `${name} is now ${ROLE_LABELS[role].toLowerCase() === 'editor' ? 'an' : 'a'} ${ROLE_LABELS[role].toLowerCase()}.`,
      });
      await load();
    } catch (err) {
      setFeedback({ tone: 'error', message: err instanceof Error ? err.message : 'Could not update this member.' });
    } finally {
      setSavingId(null);
    }
  };

  const handleLookup = async (event: React.FormEvent) => {
    event.preventDefault();
    setLookupError(null);
    setFound(null);
    setLookingUp(true);
    const result = await findAccountByEmail(organization.id, email);
    setLookingUp(false);
    if (result.error || !result.account) {
      setLookupError(result.error ?? 'Account not found.');
      return;
    }
    const existing = members?.find(m => m.user_id === result.account!.id);
    if (existing) {
      setLookupError(
        existing.member_role === 'owner'
          ? 'This account already owns the organization.'
          : `This account is already on the team as ${ROLE_LABELS[existing.member_role].toLowerCase()}${existing.status === 'inactive' ? ' (inactive). Reactivate it from the list' : ''}.`,
      );
      return;
    }
    setFound(result.account);
  };

  const handleAdd = async () => {
    if (!found) return;
    setAdding(true);
    setFeedback(null);
    try {
      await saveMember(found.id, newRole, 'active');
      setFeedback({ tone: 'success', message: `${found.username || found.email} joined ${organizationName(organization)} as ${ROLE_LABELS[newRole].toLowerCase()}.` });
      setFound(null);
      setEmail('');
      await load();
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : 'Could not add this member.');
    } finally {
      setAdding(false);
    }
  };

  const activeCount = members?.filter(m => m.status === 'active').length ?? 0;

  return (
    <div>
      <PageHeader
        title="Team Members"
        description={
          isOwner
            ? `Choose who can publish for ${organizationName(organization)}.`
            : `People who work on ${organizationName(organization)}. Only the owner can change the team.`
        }
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <SectionCard
            title="Members"
            description={members ? `${activeCount} active · ${members.length} total` : 'Loading…'}
            icon={<Users size={16} />}
          >
            {feedback && <div className="mb-4"><Notice tone={feedback.tone}>{feedback.message}</Notice></div>}
            {loadError && <Notice tone="error">{loadError}</Notice>}

            {members === null ? (
              <div className="flex justify-center py-10">
                <Loader2 size={20} className="animate-spin text-slate-300" />
              </div>
            ) : (
              <div className="-mx-5 overflow-x-auto sm:-mx-6">
                <table className="w-full min-w-[560px] text-left">
                  <thead>
                    <tr className="border-y border-slate-100 bg-slate-50/70 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      <th className="px-5 py-2.5 font-bold sm:px-6">Member</th>
                      <th className="px-3 py-2.5 font-bold">Role</th>
                      <th className="px-3 py-2.5 font-bold">Status</th>
                      {isOwner && <th className="px-5 py-2.5 text-right font-bold sm:px-6">Actions</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {members.map(member => {
                      const editable = isOwner && member.member_role !== 'owner';
                      const busy = savingId === member.user_id;
                      return (
                        <tr key={member.user_id} className={member.status === 'inactive' ? 'opacity-60' : ''}>
                          <td className="px-5 py-3 sm:px-6">
                            <div className="flex items-center gap-3">
                              <Avatar member={member} />
                              <div className="min-w-0">
                                <p className="truncate text-xs font-semibold text-slate-900">
                                  {member.username || member.email || 'Unknown account'}
                                  {member.user_id === access.userId && <span className="ml-1.5 font-medium text-slate-400">(you)</span>}
                                </p>
                                <p className="truncate text-[11px] text-slate-500">{member.email}</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-3">
                            {editable ? (
                              <select
                                aria-label={`Role for ${member.email ?? member.username ?? 'member'}`}
                                value={member.member_role}
                                disabled={busy}
                                onChange={e => updateMember(member, { role: e.target.value as AssignableRole })}
                                className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-semibold text-slate-700 outline-none focus:border-slate-400 disabled:opacity-50"
                              >
                                {ASSIGNABLE.map(r => (
                                  <option key={r} value={r}>{ROLE_LABELS[r]}</option>
                                ))}
                              </select>
                            ) : (
                              <Pill tone={member.member_role === 'owner' ? 'red' : 'slate'}>{ROLE_LABELS[member.member_role]}</Pill>
                            )}
                          </td>
                          <td className="px-3 py-3">
                            <Pill tone={member.status === 'active' ? 'emerald' : 'slate'}>
                              {member.status === 'active' ? 'Active' : 'Inactive'}
                            </Pill>
                          </td>
                          {isOwner && (
                            <td className="px-5 py-3 text-right sm:px-6">
                              {editable ? (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => updateMember(member, { status: member.status === 'active' ? 'inactive' : 'active' })}
                                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition disabled:opacity-50 ${
                                    member.status === 'active'
                                      ? 'border-slate-200 bg-white text-slate-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700'
                                      : 'border-slate-200 bg-white text-slate-600 hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-700'
                                  }`}
                                >
                                  {busy && <Loader2 size={12} className="animate-spin" />}
                                  {member.status === 'active' ? 'Deactivate' : 'Reactivate'}
                                </button>
                              ) : (
                                <span className="text-[11px] text-slate-300">—</span>
                              )}
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </SectionCard>
        </div>

        <div className="space-y-6">
          {isOwner && (
            <SectionCard title="Add a member" description="They need a SawaFlix account first." icon={<UserPlus size={16} />}>
              <form onSubmit={handleLookup} className="space-y-3">
                <Field label="Email address" htmlFor="member-email">
                  <input
                    id="member-email"
                    type="email"
                    value={email}
                    onChange={e => {
                      setEmail(e.target.value);
                      setFound(null);
                      setLookupError(null);
                    }}
                    placeholder="name@example.com"
                    className={inputClass}
                  />
                </Field>
                {!found && (
                  <button type="submit" disabled={lookingUp || !email.trim()} className={`${secondaryButtonClass} w-full`}>
                    {lookingUp ? <Loader2 size={14} className="animate-spin" /> : <Search size={14} />}
                    Find account
                  </button>
                )}
              </form>

              {lookupError && <div className="mt-3"><Notice tone="error">{lookupError}</Notice></div>}

              {found && (
                <div className="mt-3 space-y-3">
                  <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
                    <Avatar member={{ username: found.username, email: found.email, profile_image_url: null }} />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-slate-900">{found.username || found.email}</p>
                      <p className="truncate text-[11px] text-slate-500">{found.email}</p>
                    </div>
                  </div>
                  <Field label="Role" htmlFor="new-role">
                    <select id="new-role" value={newRole} onChange={e => setNewRole(e.target.value as AssignableRole)} className={inputClass}>
                      {ASSIGNABLE.map(r => (
                        <option key={r} value={r}>{ROLE_LABELS[r]}</option>
                      ))}
                    </select>
                  </Field>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => setFound(null)} disabled={adding} className={`${secondaryButtonClass} flex-1`}>
                      Cancel
                    </button>
                    <button type="button" onClick={handleAdd} disabled={adding} className={`${primaryButtonClass} flex-1`}>
                      {adding && <Loader2 size={14} className="animate-spin" />}
                      Add to team
                    </button>
                  </div>
                </div>
              )}
            </SectionCard>
          )}

          <SectionCard title="Roles" icon={<ShieldCheck size={16} />}>
            <dl className="space-y-3">
              {ROLE_DESCRIPTIONS.map(({ role, text }) => (
                <div key={role} className="flex items-start gap-3">
                  <dt className="w-16 shrink-0">
                    <Pill tone={role === 'owner' ? 'red' : 'slate'}>{ROLE_LABELS[role]}</Pill>
                  </dt>
                  <dd className="text-[11px] leading-relaxed text-slate-500">{text}</dd>
                </div>
              ))}
            </dl>
          </SectionCard>
        </div>
      </div>
    </div>
  );
}
