'use client';

import React, { useEffect, useState } from 'react';
import { BellRing, Clock, Zap, Users } from 'lucide-react';

export interface PlaylistNotifyValue {
  enabled: boolean;
  mode: 'now' | 'scheduled';
  scheduledAt: string; // datetime-local string
  title: string;
  message: string;
}

interface PlaylistNotifyFormProps {
  value: PlaylistNotifyValue;
  onChange: (patch: Partial<PlaylistNotifyValue>) => void;
  accentColor: string;
  playlistTitle: string;
}

function useCountdown(targetIso: string) {
  const [remainingMs, setRemainingMs] = useState<number | null>(null);

  useEffect(() => {
    if (!targetIso) {
      setRemainingMs(null);
      return;
    }
    const target = new Date(targetIso).getTime();
    if (Number.isNaN(target)) {
      setRemainingMs(null);
      return;
    }
    const tick = () => setRemainingMs(Math.max(0, target - Date.now()));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [targetIso]);

  return remainingMs;
}

function formatCountdown(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (days > 0) return `${days}d ${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h ${minutes}m ${seconds}s`;
  if (minutes > 0) return `${minutes}m ${seconds}s`;
  return `${seconds}s`;
}

// Earliest a schedule can be set — "now + 5 minutes" as a local string for
// the datetime-local input's min attribute.
function minScheduleValue(): string {
  const d = new Date(Date.now() + 5 * 60_000);
  d.setSeconds(0, 0);
  return d.toISOString().slice(0, 16);
}

export function PlaylistNotifyForm({ value, onChange, accentColor, playlistTitle }: PlaylistNotifyFormProps) {
  const remainingMs = useCountdown(value.mode === 'scheduled' ? value.scheduledAt : '');
  const isPast = remainingMs !== null && remainingMs <= 0;

  return (
    <div className="bg-white border border-slate-200/90 rounded-3xl p-6 sm:p-8 shadow-xs space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Notify Users</h2>
          <p className="text-xs text-slate-500 mt-1">
            Build anticipation — tell users this playlist exists, or make them wait for it with a countdown.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onChange({ enabled: !value.enabled })}
          className="w-11 h-6 rounded-full relative shrink-0 transition-colors cursor-pointer"
          style={{ backgroundColor: value.enabled ? accentColor : '#CBD5E1' }}
          aria-pressed={value.enabled}
          aria-label="Toggle notifications for this playlist"
        >
          <span
            className="absolute top-0.5 w-5 h-5 rounded-full bg-white shadow-sm transition-transform"
            style={{ transform: value.enabled ? 'translateX(22px)' : 'translateX(2px)' }}
          />
        </button>
      </div>

      {!value.enabled ? (
        <div className="py-6 text-center border border-dashed border-slate-200 rounded-xl">
          <p className="text-xs text-slate-400">Notifications are off — publishing this playlist will stay quiet.</p>
        </div>
      ) : (
        <>
          {/* Send mode */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => onChange({ mode: 'now' })}
              className={`text-left p-4 rounded-2xl border transition-all cursor-pointer ${
                value.mode === 'now' ? 'bg-red-50/70 border-red-200 ring-2 ring-red-500/20' : 'bg-white border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className={`w-8 h-8 rounded-xl flex items-center justify-center mb-2 ${value.mode === 'now' ? 'bg-red-100 text-red-600' : 'bg-slate-100 text-slate-500'}`}>
                <Zap size={15} />
              </div>
              <p className="text-xs font-bold text-slate-900">Notify immediately</p>
              <p className="text-[11px] text-slate-500 mt-0.5">Sent the moment this playlist is published.</p>
            </button>
            <button
              type="button"
              onClick={() => onChange({ mode: 'scheduled', scheduledAt: value.scheduledAt || minScheduleValue() })}
              className={`text-left p-4 rounded-2xl border transition-all cursor-pointer ${
                value.mode === 'scheduled' ? 'bg-red-50/70 border-red-200 ring-2 ring-red-500/20' : 'bg-white border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className={`w-8 h-8 rounded-xl flex items-center justify-center mb-2 ${value.mode === 'scheduled' ? 'bg-red-100 text-red-600' : 'bg-slate-100 text-slate-500'}`}>
                <Clock size={15} />
              </div>
              <p className="text-xs font-bold text-slate-900">Schedule with a countdown</p>
              <p className="text-[11px] text-slate-500 mt-0.5">Build hype — users see a &quot;releases in...&quot; timer until it fires.</p>
            </button>
          </div>

          {value.mode === 'scheduled' && (
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1.5">Release Date &amp; Time *</label>
              <input
                type="datetime-local"
                min={minScheduleValue()}
                value={value.scheduledAt}
                onChange={(e) => onChange({ scheduledAt: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-slate-400 focus:ring-2 focus:ring-slate-900/10 bg-white text-slate-900 text-sm focus:outline-none transition-all"
              />
              {value.scheduledAt && (
                <div className="mt-3 flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200/70">
                  <div className="w-8 h-8 rounded-full flex items-center justify-center shrink-0" style={{ backgroundColor: accentColor + '1A', color: accentColor }}>
                    <Clock size={15} />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-900">
                      {isPast ? 'This time has already passed' : remainingMs !== null ? `Releases in ${formatCountdown(remainingMs)}` : '—'}
                    </p>
                    <p className="text-[10px] text-slate-400">Updates live, second by second — this is what users will count down to.</p>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Message content */}
          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1.5">Notification Title</label>
            <input
              type="text"
              value={value.title}
              onChange={(e) => onChange({ title: e.target.value })}
              placeholder={`New playlist: ${playlistTitle || 'Untitled playlist'}`}
              maxLength={100}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-slate-400 focus:ring-2 focus:ring-slate-900/10 bg-white text-slate-900 text-sm placeholder:text-slate-400 focus:outline-none transition-all"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1.5">Message</label>
            <textarea
              rows={2}
              value={value.message}
              onChange={(e) => onChange({ message: e.target.value })}
              placeholder="Watch the latest collection on Sawaflix!"
              maxLength={200}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-slate-400 focus:ring-2 focus:ring-slate-900/10 bg-white text-slate-900 text-sm placeholder:text-slate-400 focus:outline-none transition-all resize-none"
            />
          </div>

          {/* Preview */}
          <div>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wide mb-2">Preview — exactly what users will see</p>
            <div className="flex items-start gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200/70">
              <div className="w-8 h-8 rounded-full flex items-center justify-center shrink-0" style={{ backgroundColor: accentColor + '1A', color: accentColor }}>
                <BellRing size={15} />
              </div>
              <div className="min-w-0">
                <p className="text-[11.5px] font-bold text-slate-900 leading-snug">
                  {value.title || `New playlist: ${playlistTitle || 'Untitled playlist'}`}
                </p>
                <p className="text-[10.5px] text-slate-500 mt-0.5">{value.message || 'Watch the latest collection on Sawaflix!'}</p>
                <p className="text-[9.5px] text-slate-400 mt-1">
                  {value.mode === 'scheduled' && value.scheduledAt && !isPast
                    ? `sends in ${remainingMs !== null ? formatCountdown(remainingMs) : '—'}`
                    : 'sends on publish'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 text-[10.5px] text-slate-500 mt-2">
              <Users size={12} className="text-slate-400" />
              <span>This will notify every user with notifications enabled.</span>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
