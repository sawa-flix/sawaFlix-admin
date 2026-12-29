'use client';

import React, { useState, useEffect } from 'react';
import { TrendingUp, Users, PlaySquare, Eye, ArrowUpRight, ArrowDownRight, BarChart3, PieChart } from 'lucide-react';
import { createClient } from '@/utils/supabase/client';

const supabase = createClient();

// Real SVG Line Chart component
function LineChart({ data, color, height = 120 }: { data: number[]; color: string; height?: number }) {
  if (!data || data.length === 0) return null;
  const max = Math.max(...data, 1);
  const min = Math.min(...data, 0);
  const range = max - min || 1;
  const w = 400;
  const h = height;
  const pad = 8;

  const points = data.map((v, i) => ({
    x: pad + (i / (data.length - 1)) * (w - pad * 2),
    y: pad + (1 - (v - min) / range) * (h - pad * 2)
  }));

  const pathD = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const areaD = `${pathD} L ${points[points.length - 1].x.toFixed(1)},${h} L ${points[0].x.toFixed(1)},${h} Z`;

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full" style={{ height }}>
      <defs>
        <linearGradient id={`grad-${color.replace('#','')}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.15" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      {/* Grid lines */}
      {[0.25, 0.5, 0.75].map(frac => (
        <line key={frac} x1={pad} y1={pad + frac * (h - pad * 2)} x2={w - pad} y2={pad + frac * (h - pad * 2)} stroke="#e2e8f0" strokeWidth="0.5" strokeDasharray="4,4" />
      ))}
      <path d={areaD} fill={`url(#grad-${color.replace('#','')})`} />
      <path d={pathD} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      {/* End dot */}
      <circle cx={points[points.length - 1].x} cy={points[points.length - 1].y} r="4" fill={color} stroke="white" strokeWidth="2" />
    </svg>
  );
}

// Real SVG Bar Chart component
function BarChart({ data, labels, color }: { data: number[]; labels: string[]; color: string }) {
  const max = Math.max(...data, 1);
  const w = 400;
  const h = 180;
  const barW = (w - 60) / data.length - 6;

  return (
    <svg viewBox={`0 0 ${w} ${h + 24}`} className="w-full" style={{ height: h + 24 }}>
      {data.map((v, i) => {
        const barH = (v / max) * (h - 20);
        const x = 30 + i * ((w - 60) / data.length) + 3;
        const y = h - barH;
        return (
          <g key={i}>
            <rect x={x} y={y} width={barW} height={barH} rx="4" fill={color} opacity={0.8 + (i / data.length) * 0.2} />
            <text x={x + barW / 2} y={h + 16} textAnchor="middle" className="text-[9px] fill-slate-400 font-medium">{labels[i]}</text>
            <text x={x + barW / 2} y={y - 6} textAnchor="middle" className="text-[9px] fill-slate-600 font-bold">{v}</text>
          </g>
        );
      })}
    </svg>
  );
}

// SVG Donut Chart
function DonutChart({ segments, size = 140 }: { segments: { value: number; color: string; label: string }[]; size?: number }) {
  const total = segments.reduce((a, b) => a + b.value, 0) || 1;
  const r = 50;
  const cx = 60;
  const cy = 60;
  let cumAngle = -90;

  const arcs = segments.map((seg) => {
    const angle = (seg.value / total) * 360;
    const startRad = (cumAngle * Math.PI) / 180;
    const endRad = ((cumAngle + angle) * Math.PI) / 180;
    const x1 = cx + r * Math.cos(startRad);
    const y1 = cy + r * Math.sin(startRad);
    const x2 = cx + r * Math.cos(endRad);
    const y2 = cy + r * Math.sin(endRad);
    const largeArc = angle > 180 ? 1 : 0;
    cumAngle += angle;
    return { ...seg, d: `M ${cx},${cy} L ${x1},${y1} A ${r},${r} 0 ${largeArc} 1 ${x2},${y2} Z` };
  });

  return (
    <div className="flex items-center gap-6">
      <svg viewBox="0 0 120 120" width={size} height={size}>
        {arcs.map((arc, i) => (
          <path key={i} d={arc.d} fill={arc.color} stroke="white" strokeWidth="2" />
        ))}
        <circle cx={cx} cy={cy} r="30" fill="white" />
        <text x={cx} y={cy - 2} textAnchor="middle" className="text-[14px] fill-slate-900 font-black">{total}</text>
        <text x={cx} y={cy + 12} textAnchor="middle" className="text-[7px] fill-slate-400 font-medium">total</text>
      </svg>
      <div className="flex flex-col gap-2">
        {segments.map((s, i) => (
          <div key={i} className="flex items-center gap-2 text-xs">
            <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
            <span className="text-slate-600 font-medium">{s.label}</span>
            <span className="text-slate-900 font-bold ml-auto">{s.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// Buckets ISO timestamps into day-counts for the last `days` days (oldest first),
// so trend charts reflect what actually happened instead of Math.random() noise.
function bucketByDay(timestamps: string[], days: number): number[] {
  const buckets = new Array(days).fill(0);
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const dayMs = 24 * 60 * 60 * 1000;
  for (const ts of timestamps) {
    const t = new Date(ts).getTime();
    const dayIndex = days - 1 - Math.floor((todayStart - new Date(new Date(t).getFullYear(), new Date(t).getMonth(), new Date(t).getDate()).getTime()) / dayMs);
    if (dayIndex >= 0 && dayIndex < days) buckets[dayIndex] += 1;
  }
  return buckets;
}

function weekOverWeekChange(timestamps: string[]): { pct: number; positive: boolean } | null {
  const now = Date.now();
  const weekMs = 7 * 24 * 60 * 60 * 1000;
  let thisWeek = 0;
  let lastWeek = 0;
  for (const ts of timestamps) {
    const age = now - new Date(ts).getTime();
    if (age <= weekMs) thisWeek += 1;
    else if (age <= weekMs * 2) lastWeek += 1;
  }
  if (lastWeek === 0) return thisWeek > 0 ? { pct: 100, positive: true } : null;
  const pct = ((thisWeek - lastWeek) / lastWeek) * 100;
  return { pct: Math.round(pct * 10) / 10, positive: pct >= 0 };
}

export default function AdminAnalyticsPage() {
  const [contentCount, setContentCount] = useState(0);
  const [userCount, setUserCount] = useState(0);
  const [totalViews, setTotalViews] = useState(0);
  const [verifiedCount, setVerifiedCount] = useState(0);
  const [categoryData, setCategoryData] = useState<{ name: string; count: number }[]>([]);
  const [contentTrend, setContentTrend] = useState<number[]>(new Array(14).fill(0));
  const [userTrendData, setUserTrendData] = useState<number[]>(new Array(14).fill(0));
  const [weeklyUploads, setWeeklyUploads] = useState<number[]>(new Array(7).fill(0));
  const [contentChange, setContentChange] = useState<{ pct: number; positive: boolean } | null>(null);
  const [userChange, setUserChange] = useState<{ pct: number; positive: boolean } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchRealData = async () => {
      try {
        const { count: cCount } = await supabase.from('contents').select('*', { count: 'exact', head: true });
        setContentCount(cCount || 0);

        const { count: uCount } = await supabase.from('users').select('*', { count: 'exact', head: true });
        setUserCount(uCount || 0);

        const { count: vCount } = await supabase.from('users').select('*', { count: 'exact', head: true }).eq('is_verified', true);
        setVerifiedCount(vCount || 0);

        const { data: contents } = await supabase.from('contents').select('category, view_count, created_at');
        if (contents) {
          const catMap: Record<string, number> = {};
          let viewSum = 0;
          for (const c of contents as any[]) {
            const cat = c.category || 'Other';
            catMap[cat] = (catMap[cat] || 0) + 1;
            viewSum += c.view_count || 0;
          }
          setCategoryData(Object.entries(catMap).map(([name, count]) => ({ name, count })));
          setTotalViews(viewSum);

          const contentTimestamps = (contents as any[]).map((c) => c.created_at);
          setContentTrend(bucketByDay(contentTimestamps, 14));
          setWeeklyUploads(bucketByDay(contentTimestamps, 7));
          setContentChange(weekOverWeekChange(contentTimestamps));
        }

        const { data: usersRows } = await supabase.from('users').select('created_at');
        if (usersRows) {
          const userTimestamps = (usersRows as any[]).map((u) => u.created_at);
          setUserTrendData(bucketByDay(userTimestamps, 14));
          setUserChange(weekOverWeekChange(userTimestamps));
        }
      } catch (e) {
        console.warn('Analytics data fetch error:', e);
      } finally {
        setLoading(false);
      }
    };
    fetchRealData();
  }, []);

  const formatChange = (c: { pct: number; positive: boolean } | null) =>
    c ? `${c.positive ? '+' : ''}${c.pct}%` : 'No data yet';

  const stats = [
    { title: 'Total Content', value: loading ? '...' : contentCount.toLocaleString(), change: formatChange(contentChange), positive: contentChange?.positive ?? true, icon: PlaySquare, color: '#E50914' },
    { title: 'Platform Users', value: loading ? '...' : userCount.toLocaleString(), change: formatChange(userChange), positive: userChange?.positive ?? true, icon: Users, color: '#3B82F6' },
    { title: 'Total Views', value: loading ? '...' : totalViews.toLocaleString(), change: 'All-time', positive: true, icon: Eye, color: '#10B981' },
    {
      title: 'Verified Users',
      value: loading ? '...' : verifiedCount.toLocaleString(),
      change: loading || userCount === 0 ? '—' : `${Math.round((verifiedCount / userCount) * 100)}% of users`,
      positive: true,
      icon: TrendingUp,
      color: '#8B5CF6',
    },
  ];

  const dayLabels = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    return d.toLocaleDateString('en-US', { weekday: 'short' });
  });

  const donutSegments = categoryData.map((c, i) => ({
    value: c.count,
    color: ['#E50914', '#3B82F6', '#10B981', '#F59E0B', '#8B5CF6', '#EC4899'][i % 6],
    label: c.name.charAt(0).toUpperCase() + c.name.slice(1),
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Analytics & Insights</h1>
        <p className="text-xs text-slate-500 mt-1">Platform viewership, media consumption, and engagement trends.</p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((s, i) => {
          const Icon = s.icon;
          return (
            <div key={i} className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">{s.title}</span>
                <div className="w-9 h-9 rounded-2xl flex items-center justify-center" style={{ backgroundColor: `${s.color}10` }}>
                  <Icon size={16} style={{ color: s.color }} />
                </div>
              </div>
              <div className="mt-3 flex items-baseline justify-between">
                <span className="text-2xl font-black text-slate-900">{s.value}</span>
                <span
                  className={`text-xs font-bold inline-flex items-center gap-0.5 ${
                    s.positive ? 'text-emerald-600' : 'text-rose-600'
                  }`}
                >
                  {s.positive ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}
                  {s.change}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Line Chart - Content Published Trend */}
        <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Content Published</h2>
              <p className="text-[11px] text-slate-400 mt-0.5">Uploads per day, last 14 days</p>
            </div>
            <div className="w-8 h-8 rounded-xl bg-red-50 text-red-500 flex items-center justify-center">
              <BarChart3 size={15} />
            </div>
          </div>
          <LineChart data={contentTrend} color="#E50914" height={140} />
        </div>

        {/* Line Chart - Users Trend */}
        <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">User Growth</h2>
              <p className="text-[11px] text-slate-400 mt-0.5">New signups per day, last 14 days</p>
            </div>
            <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-500 flex items-center justify-center">
              <Users size={15} />
            </div>
          </div>
          <LineChart data={userTrendData} color="#3B82F6" height={140} />
        </div>
      </div>

      {/* Bar Chart + Donut Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Bar Chart - Weekly Uploads */}
        <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Weekly Uploads</h2>
              <p className="text-[11px] text-slate-400 mt-0.5">Content uploaded per day this week</p>
            </div>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-500 flex items-center justify-center">
              <PlaySquare size={15} />
            </div>
          </div>
          <BarChart data={weeklyUploads} labels={dayLabels} color="#10B981" />
        </div>

        {/* Donut Chart - Category Distribution */}
        <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Content Categories</h2>
              <p className="text-[11px] text-slate-400 mt-0.5">Distribution by category type</p>
            </div>
            <div className="w-8 h-8 rounded-xl bg-purple-50 text-purple-500 flex items-center justify-center">
              <PieChart size={15} />
            </div>
          </div>
          <div className="flex items-center justify-center pt-4">
            {donutSegments.length > 0 ? (
              <DonutChart segments={donutSegments} />
            ) : (
              <p className="text-xs text-slate-400 py-8">{loading ? 'Loading...' : 'No content yet to categorize.'}</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
