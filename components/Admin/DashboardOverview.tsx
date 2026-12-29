'use client';

import React from 'react';
import Link from 'next/link';
import {
  Upload,
  CheckCircle2,
  Clock,
  AlertTriangle,
  BellRing,
  Film,
  RefreshCw,
  Clock3,
} from 'lucide-react';
import { useUploadManager } from '@/contexts/UploadManagerContext';

// TODO(backend): KPIs, Notification Delivery and Needs Attention are still
// realistic placeholders. Wire these up once the corresponding endpoints exist:
//   - KPIs                       -> GET /api/admin/content?status=processing (admin-backend)
//   - "Notification Delivery"    -> an aggregate endpoint over the notifications
//                                   table (sent/delivered/failed in the last 24h)
//   - "Needs Attention"          -> GET /api/admin/content?status=failed
// Keep the plain-language copy pattern when wiring real data — never surface
// a raw backend status string ("processing", "failed") directly in this UI.
// The Processing Queue panel below IS real — it reads live progress from
// UploadManagerContext, the same state that drives the persistent upload tray.

interface Kpi {
  label: string;
  value: string;
  sub: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  tint: 'success' | 'info' | 'danger' | 'primary';
}

const KPIS: Kpi[] = [
  { label: 'Published Today', value: '6', sub: '+2 vs yesterday', icon: CheckCircle2, tint: 'success' },
  { label: 'Processing Now', value: '3', sub: '~4 min per video', icon: Clock, tint: 'info' },
  { label: 'Needs Attention', value: '1', sub: '1 failed upload', icon: AlertTriangle, tint: 'danger' },
  { label: 'Notifications (24h)', value: '100%', sub: '48 sent · 48 delivered', icon: BellRing, tint: 'primary' },
];

const TINTS: Record<Kpi['tint'], { bg: string; text: string }> = {
  success: { bg: 'bg-emerald-50', text: 'text-emerald-500' },
  info: { bg: 'bg-blue-50', text: 'text-blue-500' },
  danger: { bg: 'bg-rose-50', text: 'text-rose-500' },
  primary: { bg: 'bg-red-50', text: 'text-red-500' },
};

interface QueueItem {
  title: string;
  statusText: string;
  pct: number;
  eta: string;
}

// Shown only when nothing is actively uploading, so the panel never looks empty
// before real processing-queue data (encoding/HLS status) is wired up.
const FALLBACK_QUEUE: QueueItem[] = [
  { title: 'Ancestral Masks of the Grassfields — Ep. 3', statusText: 'Creating reels from your video…', pct: 62, eta: 'About 3 minutes left' },
  { title: 'Mbororo Seasonal Migration (Documentary)', statusText: 'Checking video quality…', pct: 24, eta: 'About 7 minutes left' },
  { title: 'Royal Drums of Bamum — Ep. 1', statusText: 'Almost done — finishing up…', pct: 91, eta: 'Less than a minute left' },
];

function formatBytes(bytes: number) {
  const mb = bytes / (1024 * 1024);
  if (mb >= 1024) return `${(mb / 1024).toFixed(1)} GB`;
  return `${mb.toFixed(0)} MB`;
}

const STATUS_TEXT: Record<string, string> = {
  uploading: 'Uploading to Sawaflix storage…',
  paused: 'Paused by you',
  'needs-reselect': 'Interrupted — re-select the file to resume',
  error: 'Failed — re-select the file to retry',
  completed: 'Uploaded — queued for processing',
};

function KpiCard({ kpi }: { kpi: Kpi }) {
  const Icon = kpi.icon;
  const tint = TINTS[kpi.tint];
  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">{kpi.label}</span>
        <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${tint.bg} ${tint.text}`}>
          <Icon size={15} />
        </div>
      </div>
      <div className="text-2xl font-extrabold text-slate-900 font-montserrat">{kpi.value}</div>
      <div className="text-[11px] text-slate-400">{kpi.sub}</div>
    </div>
  );
}

function ProcessingQueuePanel() {
  const { uploads } = useUploadManager();
  const hasRealUploads = uploads.length > 0;
  const activeCount = uploads.filter((u) => u.status === 'uploading').length;

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 flex-[1.85] min-w-0">
      <div className="flex items-center justify-between mb-5">
        <h3 className="text-sm font-bold text-slate-900">{hasRealUploads ? 'Your Uploads' : 'Processing Queue'}</h3>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-50 text-blue-600 text-[10px] font-bold">
          <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
          {hasRealUploads ? `${activeCount} IN PROGRESS` : `${FALLBACK_QUEUE.length} IN PROGRESS`}
        </span>
      </div>
      {hasRealUploads ? (
        <ul className="divide-y divide-slate-100">
          {uploads.map((item) => {
            const pct = item.fileSize > 0 ? Math.min(100, Math.round((item.progressBytes / item.fileSize) * 100)) : 0;
            return (
              <li key={item.sessionId} className="flex items-center gap-3.5 py-3.5 first:pt-0 last:pb-0">
                <div className="w-14 h-10 rounded-lg bg-slate-50 border border-slate-200/70 flex items-center justify-center shrink-0">
                  <Film size={16} className="text-slate-400" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-slate-900 truncate">{item.fileName}</p>
                  <div className="flex items-center gap-2 mt-1.5">
                    <div className="w-40 h-1.5 bg-slate-100 rounded-full overflow-hidden shrink-0">
                      <div
                        className={`h-full rounded-full ${item.status === 'error' ? 'bg-rose-400' : item.status === 'completed' ? 'bg-emerald-500' : 'bg-red-500'}`}
                        style={{ width: `${item.status === 'completed' ? 100 : pct}%` }}
                      />
                    </div>
                    <span className="text-[10px] font-semibold text-red-600 shrink-0">{item.status === 'completed' ? 100 : pct}%</span>
                    <span className="text-[11px] text-slate-500 truncate">{STATUS_TEXT[item.status]}</span>
                  </div>
                  <p className="text-[10px] text-slate-400 mt-1">
                    {formatBytes(item.progressBytes)} / {formatBytes(item.fileSize)}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <ul className="divide-y divide-slate-100">
          {FALLBACK_QUEUE.map((item) => (
            <li key={item.title} className="flex items-center gap-3.5 py-3.5 first:pt-0 last:pb-0">
              <div className="w-14 h-10 rounded-lg bg-slate-50 border border-slate-200/70 flex items-center justify-center shrink-0">
                <Film size={16} className="text-slate-400" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-slate-900 truncate">{item.title}</p>
                <div className="flex items-center gap-2 mt-1.5">
                  <div className="w-40 h-1.5 bg-slate-100 rounded-full overflow-hidden shrink-0">
                    <div className="h-full bg-red-500 rounded-full" style={{ width: `${item.pct}%` }} />
                  </div>
                  <span className="text-[10px] font-semibold text-red-600 shrink-0">{item.pct}%</span>
                  <span className="text-[11px] text-slate-500 truncate">{item.statusText}</span>
                </div>
                <p className="text-[10px] text-slate-400 mt-1">{item.eta}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function NotificationDeliveryPanel() {
  const stats: Array<{ label: string; value: string; tone?: 'success' | 'muted' }> = [
    { label: 'Sent', value: '48 users' },
    { label: 'In-app delivered', value: '48 / 48', tone: 'success' },
    { label: 'Push delivered', value: '31 / 35', tone: 'success' },
    { label: 'Failed (retrying)', value: '0', tone: 'muted' },
  ];
  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 flex-1 min-w-0">
      <div className="flex items-center justify-between mb-5">
        <h3 className="text-sm font-bold text-slate-900">Notification Delivery</h3>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-600 text-[10px] font-bold">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
          HEALTHY
        </span>
      </div>
      <div className="flex items-center gap-3 mb-5">
        <div className="w-9 h-9 rounded-full bg-emerald-50 text-emerald-500 flex items-center justify-center shrink-0">
          <CheckCircle2 size={18} />
        </div>
        <div className="min-w-0">
          <p className="text-[13px] font-bold text-slate-900">All broadcasts delivered</p>
          <p className="text-[11px] text-slate-500">Last sent 12 minutes ago</p>
        </div>
      </div>
      <div className="border-t border-slate-100 pt-3 space-y-2.5">
        {stats.map((s) => (
          <div key={s.label} className="flex items-center justify-between text-xs">
            <span className="text-slate-500">{s.label}</span>
            <span className={`font-bold ${s.tone === 'success' ? 'text-emerald-600' : s.tone === 'muted' ? 'text-slate-400' : 'text-slate-900'}`}>
              {s.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function NeedsAttentionPanel() {
  return (
    <div className="bg-rose-50/60 border border-rose-200/80 rounded-2xl p-5 flex items-center justify-between gap-4 flex-wrap">
      <div className="flex items-center gap-3.5 min-w-0">
        <div className="w-9 h-9 rounded-full bg-white text-rose-600 flex items-center justify-center shrink-0 border border-rose-100">
          <AlertTriangle size={17} />
        </div>
        <div className="min-w-0">
          <p className="text-[13px] font-bold text-slate-900 truncate">Highlanders of Oku — Ep. 2 couldn&apos;t be processed</p>
          <p className="text-[11px] text-slate-500">The video file seems to be corrupted or in an unsupported format. Try re-uploading it.</p>
          <p className="text-[10px] text-slate-400 mt-1">Failed 8 minutes ago · 2 of 3 retries used</p>
        </div>
      </div>
      <button
        type="button"
        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50 transition-colors shrink-0 cursor-pointer"
      >
        <RefreshCw size={13} /> Re-upload
      </button>
    </div>
  );
}

export default function DashboardOverview() {
  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight font-montserrat">Dashboard</h1>
          <p className="text-xs text-slate-500 mt-1">Here&apos;s what needs your attention today.</p>
        </div>
        <div className="flex flex-col items-end gap-1.5">
          <Link
            href="/admin/content/upload"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors"
          >
            <Upload size={14} /> Upload Content
          </Link>
          <span className="inline-flex items-center gap-1 text-[10px] text-slate-400">
            <Clock3 size={11} /> Updated just now
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {KPIS.map((kpi) => (
          <KpiCard key={kpi.label} kpi={kpi} />
        ))}
      </div>

      <div className="flex flex-col lg:flex-row gap-5 items-stretch">
        <ProcessingQueuePanel />
        <NotificationDeliveryPanel />
      </div>

      <NeedsAttentionPanel />
    </div>
  );
}
