'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Search, MoreVertical, AlertTriangle, RefreshCw, Users as UsersIcon } from 'lucide-react';
import { createClient } from '@/utils/supabase/client';
import { SawaflixLoader } from '@/components/SawaflixLogo';

interface PlatformUser {
  id: string;
  email: string | null;
  username: string | null;
  role: string | null;
  is_verified: boolean | null;
  created_at: string;
}

const supabase = createClient();

export default function AdminUsersPage() {
  const [users, setUsers] = useState<PlatformUser[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [search, setSearch] = useState('');

  const load = async () => {
    setStatus('loading');
    try {
      // Explicit column allowlist — this table also stores google_access_token /
      // google_refresh_token in plaintext; a select('*') here would ship those
      // OAuth tokens to the browser. Never widen this select.
      const { data, error } = await supabase
        .from('users')
        .select('id, email, username, role, is_verified, created_at')
        .order('created_at', { ascending: false })
        .limit(200);
      if (error) throw error;
      setUsers(data || []);
      setStatus('ready');
    } catch (err) {
      console.error('Failed to load users:', err);
      setStatus('error');
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) => (u.username || '').toLowerCase().includes(q) || (u.email || '').toLowerCase().includes(q)
    );
  }, [users, search]);

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">User Management</h1>
        <p className="text-xs text-slate-500 mt-1">Platform viewers, role assignments, and account permissions.</p>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between gap-3">
          <div className="relative w-72">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search users by name or email..."
              className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-red-500"
            />
          </div>
          <span className="text-xs font-semibold text-slate-400 shrink-0">{filtered.length} {filtered.length === 1 ? 'user' : 'users'}</span>
        </div>

        {status === 'loading' ? (
          <div className="py-16 flex justify-center">
            <SawaflixLoader size={40} text="Loading users..." />
          </div>
        ) : status === 'error' ? (
          <div className="py-16 flex flex-col items-center gap-3 text-center">
            <AlertTriangle className="text-rose-400" size={24} />
            <p className="text-xs text-slate-500">Couldn&apos;t load users right now.</p>
            <button
              type="button"
              onClick={load}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
            >
              <RefreshCw size={12} /> Retry
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 flex flex-col items-center gap-2 text-center text-slate-400">
            <UsersIcon size={24} />
            <p className="text-xs">{search ? 'No users match your search.' : 'No users yet.'}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-400 uppercase tracking-wider font-semibold border-b border-slate-100">
                <tr>
                  <th className="py-3 px-4">User</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Joined</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/50">
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-900">{u.username || 'Unnamed user'}</div>
                      <div className="text-[11px] text-slate-400">{u.email || '—'}</div>
                    </td>
                    <td className="py-3.5 px-4 font-medium text-slate-600 capitalize">{u.role || 'viewer'}</td>
                    <td className="py-3.5 px-4 text-slate-500">{formatDate(u.created_at)}</td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          u.is_verified
                            ? 'bg-emerald-50 text-emerald-600 border-emerald-200'
                            : 'bg-slate-100 text-slate-500 border-slate-200'
                        }`}
                      >
                        {u.is_verified ? 'Verified' : 'Unverified'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button className="p-1 text-slate-400 hover:text-slate-600 rounded">
                        <MoreVertical size={15} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
