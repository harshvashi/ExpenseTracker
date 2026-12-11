import { useState } from 'react';
import { Award, CalendarClock, CheckCheck, Flame, Trash2, Trophy, X } from 'lucide-react';
import { formatMoney, type AppNotification, type CurrencyCode } from '../types/ledger';

interface NotificationDrawerProps {
  open: boolean;
  onClose: () => void;
  notifications: AppNotification[];
  currency: CurrencyCode;
  busyDigest: boolean;
  onGenerateDigest: (focusNote?: string) => void;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onDelete: (id: string) => void;
}

export function NotificationDrawer({
  open,
  onClose,
  notifications,
  currency,
  busyDigest,
  onGenerateDigest,
  onMarkRead,
  onMarkAllRead,
  onDelete,
}: NotificationDrawerProps) {
  const [focusNote, setFocusNote] = useState('');

  if (!open) return null;

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  function getKindIcon(kind: AppNotification['kind']) {
    switch (kind) {
      case 'weekly_summary':
        return <CalendarClock className="w-4 h-4 text-stone-700 dark:text-zinc-300" />;
      case 'badge_unlocked':
        return <Award className="w-4 h-4 text-amber-700 dark:text-amber-400" />;
      case 'milestone_reached':
        return <Trophy className="w-4 h-4 text-emerald-800 dark:text-emerald-400" />;
      case 'streak_alert':
        return <Flame className="w-4 h-4 text-amber-700 dark:text-amber-400" />;
    }
  }

  function getKindLabel(kind: AppNotification['kind']) {
    switch (kind) {
      case 'weekly_summary':
        return 'Weekly Recap';
      case 'badge_unlocked':
        return 'Badge Earned';
      case 'milestone_reached':
        return 'Goal Reached';
      case 'streak_alert':
        return 'Daily Reminder';
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-stone-950/35 dark:bg-black/65 backdrop-blur-[1px]">
      <div
        role="dialog"
        aria-label="Reminders and Weekly Recaps"
        className="w-full max-w-md bg-white dark:bg-zinc-900 h-full border-l border-stone-200 dark:border-zinc-800 flex flex-col"
      >
        <div className="px-6 py-4 border-b border-stone-200 dark:border-zinc-800 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-display font-semibold text-stone-900 dark:text-zinc-100">
              Reminders &amp; Weekly Recaps
            </h2>
            <p className="text-xs text-stone-500 dark:text-zinc-400 mt-0.5">
              {unreadCount} unread
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close notifications"
            className="p-2 text-stone-500 hover:text-stone-900 dark:text-zinc-400 dark:hover:text-zinc-100 rounded-lg hover:bg-stone-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 py-3.5 border-b border-stone-200 dark:border-zinc-800 bg-[#FAF9F6] dark:bg-zinc-800/50 space-y-2.5">
          <input
            type="text"
            maxLength={160}
            value={focusNote}
            onChange={(e) => setFocusNote(e.target.value)}
            placeholder="Optional focus (e.g. Dining, Groceries, Savings)"
            className="w-full px-3 py-1.5 text-xs bg-white dark:bg-zinc-900 text-stone-900 dark:text-zinc-100 border border-stone-200 dark:border-zinc-700 rounded-md focus:outline-none focus:border-emerald-700"
          />
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                onGenerateDigest(focusNote);
                setFocusNote('');
              }}
              disabled={busyDigest}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-stone-900 dark:bg-emerald-700 rounded-md hover:bg-stone-800 dark:hover:bg-emerald-600 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              <CalendarClock className="w-3.5 h-3.5" />
              {busyDigest ? 'Preparing...' : 'Create weekly recap'}
            </button>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="inline-flex items-center gap-1 text-xs font-medium text-emerald-800 dark:text-emerald-400 hover:underline cursor-pointer whitespace-nowrap"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                Mark all read
              </button>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-stone-100 dark:divide-zinc-800">
          {notifications.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <CalendarClock className="w-7 h-7 text-stone-300 dark:text-zinc-600 mx-auto" />
              <p className="text-sm font-medium text-stone-800 dark:text-zinc-200">Nothing here yet</p>
              <p className="text-xs text-stone-500 dark:text-zinc-400">
                Your 3x daily reminders, badges, and weekly recaps appear here.
              </p>
            </div>
          ) : (
            notifications.map((notif) => (
              <div
                key={notif.id}
                className={`p-5 transition-colors ${
                  notif.isRead ? 'bg-white dark:bg-zinc-900' : 'bg-emerald-50/40 dark:bg-emerald-950/20'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs text-stone-500 dark:text-zinc-400">
                    {getKindIcon(notif.kind)}
                    <span className="font-medium text-stone-700 dark:text-zinc-300">{getKindLabel(notif.kind)}</span>
                    {notif.weekKey && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{notif.weekKey}</span>
                      </>
                    )}
                    {!notif.isRead && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-emerald-800 dark:text-emerald-400">Unread</span>
                      </>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    {!notif.isRead && (
                      <button
                        type="button"
                        onClick={() => onMarkRead(notif.id)}
                        className="px-2 py-1 text-[11px] font-medium text-stone-600 dark:text-zinc-300 hover:text-stone-900 dark:hover:text-white rounded hover:bg-stone-100 dark:hover:bg-zinc-800 cursor-pointer"
                      >
                        Read
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onDelete(notif.id)}
                      aria-label="Delete notification"
                      className="p-1 text-stone-400 hover:text-red-600 rounded hover:bg-stone-100 dark:hover:bg-zinc-800 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100 mt-1.5">{notif.title}</h3>
                <p className="text-xs text-stone-600 dark:text-zinc-400 leading-relaxed mt-1">{notif.body}</p>

                {notif.kind === 'weekly_summary' && (
                  <div className="mt-3 pt-3 border-t border-stone-200/80 dark:border-zinc-800 grid grid-cols-3 gap-2 text-xs">
                    <div>
                      <span className="text-stone-500 dark:text-zinc-400 block">7d Spend</span>
                      <span className="font-mono tabular-nums font-semibold text-stone-900 dark:text-zinc-100">
                        {formatMoney(notif.spentCents, currency, true)}
                      </span>
                    </div>
                    <div>
                      <span className="text-stone-500 dark:text-zinc-400 block">Saved</span>
                      <span className="font-mono tabular-nums font-semibold text-emerald-800 dark:text-emerald-400">
                        {formatMoney(notif.savedCents, currency, true)}
                      </span>
                    </div>
                    <div>
                      <span className="text-stone-500 dark:text-zinc-400 block">Habits</span>
                      <span className="font-mono tabular-nums font-semibold text-stone-900 dark:text-zinc-100">
                        {notif.habitsCount} done
                      </span>
                    </div>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
