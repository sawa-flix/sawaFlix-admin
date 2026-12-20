'use client';

import React, { useEffect, useState } from 'react';
import { useAdminNotifications } from '../../contexts/AdminNotificationContext';
import { CheckCircle, XCircle, Bell, UserPlus, Info, X } from 'lucide-react';

export default function AdminToast() {
  const { notifications } = useAdminNotifications();
  const [visibleQueue, setVisibleQueue] = useState<string[]>([]);

  // Monitor notifications and add to visible queue
  useEffect(() => {
    if (notifications.length > 0) {
      const latest = notifications[0];
      if (!latest.read) {
        setVisibleQueue(prev => [latest.id, ...prev].slice(0, 3));
        const timer = setTimeout(() => {
          setVisibleQueue(prev => prev.filter(id => id !== latest.id));
        }, 5000);
        return () => clearTimeout(timer);
      }
    }
  }, [notifications]);

  if (visibleQueue.length === 0) return null;

  return (
    <div className="fixed bottom-6 right-6 z-[9999] flex flex-col gap-3 pointer-events-none">
      {visibleQueue.map(id => {
        const n = notifications.find(notif => notif.id === id);
        if (!n) return null;

        const Icon = {
          approved: CheckCircle,
          rejected: XCircle,
          new_submission: Bell,
          new_user: UserPlus,
          info: Info
        }[n.type];

        const tone = {
          approved: 'bg-emerald-50 text-emerald-600 border-emerald-200',
          rejected: 'bg-rose-50 text-rose-600 border-rose-200',
          new_submission: 'bg-amber-50 text-amber-600 border-amber-200',
          new_user: 'bg-sky-50 text-sky-600 border-sky-200',
          info: 'bg-slate-100 text-slate-500 border-slate-200'
        }[n.type];

        return (
          <div
            key={id}
            role="status"
            className="flex items-start gap-3 p-3.5 rounded-2xl border border-slate-200 bg-white shadow-lg transition-all duration-300 animate-in slide-in-from-right-10 pointer-events-auto w-80"
          >
            <div className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 ${tone}`}>
              <Icon size={16} />
            </div>
            <div className="flex-1 min-w-0 pt-0.5">
              <h4 className="text-xs font-bold text-slate-900 line-clamp-1">{n.title}</h4>
              <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">{n.message}</p>
            </div>
            <button
              onClick={() => setVisibleQueue(prev => prev.filter(vid => vid !== id))}
              aria-label="Dismiss notification"
              className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <X size={14} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
