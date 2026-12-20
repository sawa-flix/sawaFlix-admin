'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ArrowLeftRight,
  Building2,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Menu,
  PlusCircle,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import SawaflixLogo, { SawaflixLoader } from '@/components/SawaflixLogo';
import { getStudioAccess, type StudioAccess } from '@/app/actions/studio';
import type { StudioMemberRole, StudioOrganization } from '@/lib/studioAccess';
import { signOutAdmin } from '@/services/authService';
import { createClient } from '@/utils/supabase/client';

const SELECTED_ORG_KEY = 'sawaflix-studio-org';
const PUBLISHER_ROLES: StudioMemberRole[] = ['owner', 'manager', 'editor'];

export const ROLE_LABELS: Record<StudioMemberRole, string> = {
  owner: 'Owner',
  manager: 'Manager',
  editor: 'Editor',
  viewer: 'Viewer',
};

interface StudioContextValue {
  access: StudioAccess;
  organization: StudioOrganization;
  role: StudioMemberRole;
  canPublish: boolean;
  isOwner: boolean;
  selectOrganization: (id: string) => void;
}

const StudioContext = createContext<StudioContextValue | null>(null);

export function useStudio(): StudioContextValue {
  const value = useContext(StudioContext);
  if (!value) throw new Error('useStudio must be used inside StudioShell');
  return value;
}

export async function signOutOfStudio() {
  await signOutAdmin();
  window.location.href = '/studio/login';
}

export function organizationName(org: Pick<StudioOrganization, 'legal_name' | 'brand_name'>) {
  return org.brand_name?.trim() || org.legal_name;
}

/* ─── Header ──────────────────────────────────────────────────────────────── */

function StudioHeader({ sidebarOpen, toggleSidebar }: { sidebarOpen: boolean; toggleSidebar: () => void }) {
  const { access, organization, role } = useStudio();
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [profile, setProfile] = useState<{ username: string | null; profile_image_url: string | null } | null>(null);

  useEffect(() => {
    if (!access.userId) return;
    createClient()
      .from('users')
      .select('username, profile_image_url')
      .eq('id', access.userId)
      .maybeSingle()
      .then(({ data }) => setProfile(data));
  }, [access.userId]);

  const displayName = profile?.username || access.email || 'Studio member';

  return (
    <header className="fixed top-0 left-0 right-0 z-50 h-16 bg-white border-b border-slate-200/80 shadow-xs">
      <div className="flex items-center justify-between h-full pl-4 pr-4 sm:pr-6 lg:pr-8">
        <div className="flex items-center">
          <button
            onClick={toggleSidebar}
            className="lg:hidden p-2 mr-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors focus:ring-2 focus:ring-red-500"
            aria-label={sidebarOpen ? 'Close sidebar' : 'Open sidebar'}
          >
            {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
          <Link href="/studio" className="flex items-center gap-2">
            <SawaflixLogo />
            <span className="text-xs font-bold text-red-500 ml-1">Studio</span>
          </Link>
        </div>

        {/* Center: current organization */}
        <div className="hidden md:flex items-center gap-2.5 max-w-md bg-slate-50/80 border border-slate-200/80 rounded-full pl-1.5 pr-4 py-1.5 shadow-xs">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white border border-slate-200 text-slate-500">
            <Building2 size={13} />
          </span>
          <span className="truncate text-xs font-semibold text-slate-700">{organizationName(organization)}</span>
          <span className="shrink-0 text-[10px] font-bold uppercase tracking-wider text-slate-400">{ROLE_LABELS[role]}</span>
        </div>

        <div className="flex items-center space-x-2 sm:space-x-3">
          {access.isAdmin && (
            <Link
              href="/admin"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 shadow-xs transition-colors hover:bg-slate-50 hover:text-slate-900"
            >
              <ShieldCheck size={14} className="text-red-500" />
              Admin portal
            </Link>
          )}

          <div className="relative">
            <button
              onClick={() => setShowProfileMenu(!showProfileMenu)}
              className="flex items-center space-x-2.5 p-1 rounded-full hover:bg-slate-100 transition-colors cursor-pointer"
              aria-label="User profile menu"
            >
              <div className="relative w-8 h-8 rounded-full overflow-hidden border border-slate-200 bg-slate-200 shadow-xs flex-shrink-0">
                {profile?.profile_image_url ? (
                  <Image src={profile.profile_image_url} alt="" fill className="object-cover aspect-square" unoptimized />
                ) : (
                  <div className="w-full h-full bg-slate-800 text-white font-bold text-xs flex items-center justify-center">
                    {displayName.charAt(0).toUpperCase()}
                  </div>
                )}
              </div>
              <div className="hidden sm:flex flex-col text-left">
                <span className="text-xs font-bold text-slate-900 leading-tight">{access.email || displayName}</span>
                <span className="text-[10px] font-semibold text-red-500 leading-tight">Organization {ROLE_LABELS[role]}</span>
              </div>
              <ChevronDown size={13} className={`hidden sm:block text-slate-400 transition-transform ${showProfileMenu ? 'rotate-180' : ''}`} />
            </button>

            {showProfileMenu && (
              <div className="absolute right-0 mt-2 w-56 bg-white rounded-2xl shadow-xl border border-slate-200 py-2 z-50">
                <div className="px-4 py-2.5 border-b border-slate-100">
                  <p className="text-xs font-bold text-slate-900 truncate">{displayName}</p>
                  <p className="text-[11px] text-slate-500 truncate">{access.email}</p>
                </div>
                {access.isAdmin && (
                  <Link href="/admin" className="block px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 transition-colors">
                    Admin portal
                  </Link>
                )}
                <button
                  onClick={signOutOfStudio}
                  className="block w-full text-left px-4 py-2 text-xs font-medium text-red-500 hover:bg-red-50 transition-colors cursor-pointer"
                >
                  Sign Out
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {showProfileMenu && <div className="fixed inset-0 z-40" onClick={() => setShowProfileMenu(false)} />}
    </header>
  );
}

/* ─── Sidebar ─────────────────────────────────────────────────────────────── */

function StudioSidebar({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { access, organization, role, canPublish, selectOrganization } = useStudio();

  const items = [
    ...(canPublish ? [{ name: 'Upload Content', href: '/studio/upload', icon: PlusCircle }] : []),
    { name: 'Team Members', href: '/studio/team', icon: Users },
  ];

  return (
    <div className="h-full flex flex-col bg-white border-r border-slate-200/80 text-slate-600 select-none">
      <nav className="flex-1 px-3.5 py-4 space-y-6 overflow-y-auto scrollbar-none">
        {/* Organization */}
        <div className="space-y-1">
          <div className="px-3 pb-2 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Organization</div>
          <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3">
            <div className="flex items-start gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-red-100 bg-red-50 text-red-500">
                <Building2 size={15} />
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-slate-900">{organizationName(organization)}</p>
                <p className="truncate text-[11px] text-slate-500">{organization.organization_type || 'Organization'}</p>
              </div>
            </div>
            <div className="mt-2.5 flex items-center justify-between border-t border-slate-200/80 pt-2.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Your role</span>
              <span className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-bold text-slate-700">
                {ROLE_LABELS[role]}
              </span>
            </div>
            {access.organizations.length > 1 && (
              <label className="mt-2.5 flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5">
                <ArrowLeftRight size={13} className="shrink-0 text-slate-400" />
                <span className="sr-only">Switch organization</span>
                <select
                  value={organization.id}
                  onChange={e => {
                    selectOrganization(e.target.value);
                    onNavigate?.();
                  }}
                  className="w-full bg-transparent text-[11px] font-semibold text-slate-700 outline-none"
                >
                  {access.organizations.map(org => (
                    <option key={org.id} value={org.id}>{organizationName(org)}</option>
                  ))}
                </select>
              </label>
            )}
          </div>
        </div>

        <div className="space-y-1">
          <div className="px-3 pb-2 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Workspace</div>
          <div className="space-y-0.5">
            {items.map(item => {
              const Icon = item.icon;
              const active = pathname === item.href || pathname?.startsWith(item.href + '/');
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavigate}
                  className={`relative flex items-center w-full px-3.5 py-2.5 rounded-xl transition-all duration-150 group font-medium text-xs ${
                    active
                      ? 'bg-red-50/70 text-red-600 font-bold border border-red-100/80 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  {active && <span className="absolute left-0 top-2 bottom-2 w-1 bg-red-500 rounded-r-full" />}
                  <Icon
                    size={17}
                    className={`shrink-0 mr-3 transition-colors duration-150 ${active ? 'text-red-500' : 'text-slate-400 group-hover:text-slate-600'}`}
                  />
                  <span className="truncate tracking-tight">{item.name}</span>
                </Link>
              );
            })}
          </div>
        </div>

        {access.isAdmin && (
          <div className="space-y-1">
            <div className="px-3 pb-2 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Admin</div>
            <Link
              href="/admin"
              className="flex items-center w-full px-3.5 py-2.5 rounded-xl text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-all duration-150 group"
            >
              <LayoutDashboard size={17} className="shrink-0 mr-3 text-slate-400 group-hover:text-slate-600" />
              Back to Admin
            </Link>
          </div>
        )}
      </nav>

      <div className="p-3.5 border-t border-slate-100">
        <button
          onClick={signOutOfStudio}
          className="flex items-center space-x-3 w-full px-3.5 py-2.5 rounded-xl hover:bg-red-50 text-slate-600 hover:text-red-500 transition-all duration-150 text-xs font-semibold cursor-pointer"
        >
          <LogOut size={16} className="text-slate-400" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );
}

/* ─── Access states ───────────────────────────────────────────────────────── */

function NoOrganization({ access }: { access: StudioAccess }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F8F9FB] p-4">
      <section className="w-full max-w-md rounded-3xl border border-slate-200/90 bg-white p-8 text-center shadow-xl shadow-slate-200/50">
        <span className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 text-slate-500">
          <Building2 size={22} />
        </span>
        <h1 className="text-lg font-bold text-slate-900">No approved organization</h1>
        <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
          {access.error ||
            `${access.email ?? 'This account'} isn't an active member of an approved organization yet. Once your application is approved, or an owner adds you to their team, the Studio opens here.`}
        </p>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          {access.isAdmin && (
            <Link href="/admin" className="rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800">
              Back to Admin
            </Link>
          )}
          <button
            onClick={signOutOfStudio}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Sign in with another account
          </button>
        </div>
      </section>
    </main>
  );
}

/* ─── Shell ───────────────────────────────────────────────────────────────── */

export default function StudioShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [access, setAccess] = useState<StudioAccess | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    getStudioAccess().then(result => {
      if (!result.userId && !result.error) {
        router.replace('/studio/login');
        return;
      }
      setSelectedId(localStorage.getItem(SELECTED_ORG_KEY));
      setAccess(result);
    });
  }, [router]);

  const selectOrganization = useCallback((id: string) => {
    localStorage.setItem(SELECTED_ORG_KEY, id);
    setSelectedId(id);
  }, []);

  const value = useMemo<StudioContextValue | null>(() => {
    if (!access || access.organizations.length === 0) return null;
    const organization = access.organizations.find(o => o.id === selectedId) ?? access.organizations[0];
    const role = organization.member_role;
    return {
      access,
      organization,
      role,
      canPublish: PUBLISHER_ROLES.includes(role),
      isOwner: role === 'owner',
      selectOrganization,
    };
  }, [access, selectedId, selectOrganization]);

  if (!access) {
    return (
      <div className="min-h-screen bg-[#F8F9FB] flex items-center justify-center">
        <SawaflixLoader size={64} text="Opening Studio…" />
      </div>
    );
  }

  if (!value) return <NoOrganization access={access} />;

  const closeSidebar = () => setSidebarOpen(false);

  return (
    <StudioContext.Provider value={value}>
      <div className="min-h-screen bg-[#F8F9FB]">
        <StudioHeader sidebarOpen={sidebarOpen} toggleSidebar={() => setSidebarOpen(open => !open)} />

        <div className="flex pt-16">
          {sidebarOpen && (
            <div
              className="fixed inset-0 bg-slate-900/40 z-40 lg:hidden backdrop-blur-xs"
              onClick={closeSidebar}
              aria-hidden="true"
            />
          )}

          <aside
            className={`fixed lg:sticky top-16 left-0 z-50 lg:z-auto w-64 h-[calc(100vh-4rem)] bg-white transform transition-transform duration-300 ease-in-out ${
              sidebarOpen ? 'translate-x-0' : '-translate-x-full'
            } lg:translate-x-0 lg:block overflow-y-auto scrollbar-none border-r border-slate-200/80 shadow-sm`}
          >
            <StudioSidebar onNavigate={closeSidebar} />
          </aside>

          <main className="flex-1 min-w-0 min-h-[calc(100vh-4rem)] overflow-auto bg-[#F8F9FB]">
            {/* key: remount pages when switching organization */}
            <div key={value.organization.id} className="px-4 sm:px-6 lg:px-8 py-8 max-w-7xl mx-auto">
              {children}
            </div>
          </main>
        </div>
      </div>
    </StudioContext.Provider>
  );
}
