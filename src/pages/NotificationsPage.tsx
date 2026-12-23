import React, { useState } from 'react';
import { Bell, CheckCheck, AlertTriangle, Package, ShieldCheck, MessageSquareWarning } from 'lucide-react';
import { AppNotification, UserProfile } from '../types';
import { markAllNotificationsRead, markNotificationRead } from '../services/dataService';
import { useLanguage } from '../contexts/LanguageContext';
import { useToast } from '../components/Toast';
import { EmptyState } from '../components/EmptyState';
import { formatTimeAgo } from '../utils/format';

interface NotificationsPageProps {
  profile: UserProfile;
  notifications: AppNotification[];
}

export const NotificationsPage: React.FC<NotificationsPageProps> = ({ profile, notifications }) => {
  const { t } = useLanguage();
  const { showToast } = useToast();
  const [filter, setFilter] = useState<'ALL' | 'UNREAD'>('ALL');
  const [busy, setBusy] = useState(false);

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const visible = filter === 'UNREAD' ? notifications.filter((n) => !n.isRead) : notifications;

  const handleMarkAll = async () => {
    setBusy(true);
    try {
      await markAllNotificationsRead(profile.uid);
      showToast('All notifications marked read.');
    } catch {
      showToast('Failed to update notifications.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const iconFor = (type: AppNotification['type']) => {
    switch (type) {
      case 'EMERGENCY':
      case 'ALERT':
        return <AlertTriangle className="w-4.5 h-4.5 text-[#EA580C]" />;
      case 'APPROVAL':
        return <ShieldCheck className="w-4.5 h-4.5 text-[#10B981]" />;
      case 'COMPLAINT':
        return <MessageSquareWarning className="w-4.5 h-4.5 text-[#F59E0B]" />;
      default:
        return <Package className="w-4.5 h-4.5 text-[#114B29] dark:text-[#34D399]" />;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#072916] dark:text-white">
            {t('navNotifications')}
          </h1>
          <p className="text-sm text-[#1A683B]/75 dark:text-[#D6F7E8]/65 mt-0.5 tabular-nums">
            {unreadCount} unread alert{unreadCount === 1 ? '' : 's'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex p-1 rounded-xl bg-white dark:bg-[#0F1D15] border border-[#DCE8E0] dark:border-[#284634]">
            {(['ALL', 'UNREAD'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  filter === f
                    ? 'bg-[#114B29] text-white dark:bg-[#10B981] dark:text-[#072916]'
                    : 'text-[#114B29]/70 dark:text-[#D6F7E8]/70'
                }`}
              >
                {f === 'ALL' ? 'All' : 'Unread'}
              </button>
            ))}
          </div>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={handleMarkAll}
              disabled={busy}
              className="px-3.5 py-2 rounded-xl bg-[#114B29] text-white dark:bg-[#10B981] dark:text-[#072916] text-xs font-bold inline-flex items-center gap-1.5 hover:opacity-90 disabled:opacity-60"
            >
              <CheckCheck className="w-4 h-4" />
              {t('markAllRead')}
            </button>
          )}
        </div>
      </div>

      {visible.length === 0 ? (
        <EmptyState
          icon={Bell}
          title={t('noNotifications')}
          description="Real-time alerts for food batches, QR scans, volunteer dispatch, and approvals appear here."
        />
      ) : (
        <div className="space-y-2.5">
          {visible.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => {
                if (!n.isRead) void markNotificationRead(n.id);
              }}
              className={`w-full text-left surface-card p-4 flex items-start gap-3.5 transition-all hover:border-[#10B981]/50 ${
                !n.isRead
                  ? 'border-l-4 border-l-[#10B981] bg-[#D6F7E8]/25 dark:bg-[#10B981]/8'
                  : 'opacity-80'
              }`}
            >
              <div className="w-10 h-10 rounded-xl bg-[#F4F8F5] dark:bg-[#07100B] border border-[#DCE8E0] dark:border-[#284634] flex items-center justify-center shrink-0">
                {iconFor(n.type)}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {!n.isRead && (
                      <span className="w-2 h-2 rounded-full bg-[#EA580C] shrink-0" />
                    )}
                    <span className="font-display font-bold text-sm text-[#072916] dark:text-white truncate">
                      {n.title}
                    </span>
                  </div>
                  <span className="font-mono text-[10px] text-[#1A683B]/70 dark:text-[#D6F7E8]/60 shrink-0">
                    {formatTimeAgo(n.createdAt)}
                  </span>
                </div>
                <p className="text-xs text-[#0B1F14]/75 dark:text-[#D6F7E8]/75 mt-1 leading-relaxed">
                  {n.message}
                </p>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
