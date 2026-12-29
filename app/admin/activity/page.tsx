'use client';

import React, { useEffect, useState } from 'react';
import { Activity, Upload, ListMusic, ShieldCheck, Clock, AlertTriangle, RefreshCw } from 'lucide-react';
import { createClient } from '@/utils/supabase/client';
import { listPlaylists } from '@/services/playlistService';
import { SawaflixLoader } from '@/components/SawaflixLogo';

interface ActivityItem {
  id: string;
  title: string;
  desc: string;
  at: number;
  icon: React.ComponentType<{ size?: number }>;
  color: string;
}

const supabase = createClient();

function relativeTime(at: number): string {
  const diffMs = Date.now() - at;
  const mins = Math.round(diffMs / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min${mins === 1 ? '' : 's'} ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`;
  const days = Math.round(hours / 24);
  return `${days} day${days === 1 ? '' : 's'} ago`;
}

export default function AdminActivityPage() {
  const [items, setItems] = useState<ActivityItem[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  const load = async () => {
    setStatus('loading');
    try {
      const events: ActivityItem[] = [];

      // Recently created/published content — real rows from the contents table.
      const { data: contents, error: contentsError } = await supabase
        .from('contents')
        .select('id, title, visibility, created_at')
        .order('created_at', { ascending: false })
        .limit(15);
      if (contentsError) throw contentsError;
      for (const c of contents || []) {
        events.push({
          id: `content-${c.id}`,
          title: c.visibility === 'public' ? 'Content Published' : 'Content Added',
          desc: `"${c.title || 'Untitled'}" ${c.visibility === 'public' ? 'is now live on the main feed' : 'was added to the catalog'}`,
          at: new Date(c.created_at).getTime(),
          icon: Upload,
          color: 'text-red-500 bg-red-50',
        });
      }

      // Recently created/published playlists — from the admin-backend Postgres service.
      try {
        const playlists = await listPlaylists();
        for (const p of playlists.slice(0, 15)) {
          events.push({
            id: `playlist-${p.id}`,
            title: p.status === 'published' ? 'Playlist Published' : 'Playlist Created',
            desc: `"${p.title}" ${p.status === 'published' ? 'was published' : 'was created as a draft'} (${p.itemCount} videos)`,
            at: new Date(p.status === 'published' ? p.updatedAt : p.createdAt).getTime(),
            icon: ListMusic,
            color: 'text-indigo-500 bg-indigo-50',
          });
        }
      } catch (playlistErr) {
        console.warn('Activity feed: could not load playlists', playlistErr);
      }

      // Verification/moderation actions, if the audit table exists and is reachable.
      try {
        const { data: actions } = await supabase
          .from('admin_actions')
          .select('id, action, target_id, created_at')
          .order('created_at', { ascending: false })
          .limit(10);
        for (const a of actions || []) {
          events.push({
            id: `action-${a.id}`,
            title: 'Moderation Action',
            desc: `${a.action || 'Action'} recorded for ${a.target_id || 'a creator'}`,
            at: new Date(a.created_at).getTime(),
            icon: ShieldCheck,
            color: 'text-emerald-500 bg-emerald-50',
          });
        }
      } catch {
        // admin_actions may not exist yet in every environment — not fatal.
      }

      events.sort((a, b) => b.at - a.at);
      setItems(events.slice(0, 20));
      setStatus('ready');
    } catch (err) {
      console.error('Failed to load activity feed:', err);
      setStatus('error');
    }
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Audit & Activity Log</h1>
        <p className="text-xs text-slate-500 mt-1">Real trail of recent uploads, publishes, and moderation actions.</p>
      </div>

      <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs">
        {status === 'loading' ? (
          <div className="py-10 flex justify-center">
            <SawaflixLoader size={40} text="Loading activity..." />
          </div>
        ) : status === 'error' ? (
          <div className="py-10 flex flex-col items-center gap-3 text-center">
            <AlertTriangle className="text-rose-400" size={24} />
            <p className="text-xs text-slate-500">Couldn&apos;t load the activity log right now.</p>
            <button
              type="button"
              onClick={load}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
            >
              <RefreshCw size={12} /> Retry
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="py-10 flex flex-col items-center gap-2 text-center text-slate-400">
            <Activity size={24} />
            <p className="text-xs">Nothing to show yet — activity will appear here as content is uploaded and published.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {items.map((act) => {
              const Icon = act.icon;
              return (
                <div key={act.id} className="py-4 first:pt-0 last:pb-0 flex items-start justify-between gap-4">
                  <div className="flex items-start space-x-3.5 min-w-0">
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${act.color}`}>
                      <Icon size={17} />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-xs font-bold text-slate-900">{act.title}</h3>
                      <p className="text-xs text-slate-500 mt-0.5 truncate">{act.desc}</p>
                    </div>
                  </div>
                  <span className="text-[11px] font-medium text-slate-400 flex items-center gap-1 shrink-0">
                    <Clock size={12} /> {relativeTime(act.at)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
