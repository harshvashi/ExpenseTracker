import { useState } from 'react';
import {
  CheckCircle2,
  Download,
  Flame,
  Landmark,
  LayoutGrid,
  Plus,
  ShieldCheck,
  Smartphone,
  Terminal,
  X,
} from 'lucide-react';
import { formatMoney, type CurrencyCode } from '../types/ledger';
import { BrandMark } from './BrandMark';

interface MobileAppModalProps {
  open: boolean;
  onClose: () => void;
  canPromptInstall: boolean;
  isInstalled: boolean;
  isIos: boolean;
  onInstallApp: () => Promise<void>;
  todayExpenseCount: number;
  currentStreak: number;
  monthSpentCents: number;
  currency: CurrencyCode;
  hasPin: boolean;
  onQuickNavigate: (action: 'expense' | 'habits' | 'investments' | 'goals') => void;
  onOpenSettings: () => void;
}

export function MobileAppModal({
  open,
  onClose,
  canPromptInstall,
  isInstalled,
  isIos,
  onInstallApp,
  todayExpenseCount,
  currentStreak,
  monthSpentCents,
  currency,
  hasPin,
  onQuickNavigate,
  onOpenSettings,
}: MobileAppModalProps) {
  const [tab, setTab] = useState<'install' | 'widget'>('install');

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/50 dark:bg-zinc-950/75 backdrop-blur-[1px]">
      <div className="w-full max-w-xl bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-2xl overflow-hidden max-h-[92vh] flex flex-col">
        <div className="px-6 py-4 border-b border-stone-200 dark:border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Smartphone className="w-4 h-4 text-emerald-800 dark:text-emerald-400" />
            <h2 className="text-base font-display font-semibold text-stone-900 dark:text-zinc-100">
              Phone App &amp; Android Home Widgets
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close mobile app modal"
            className="p-1.5 text-stone-500 hover:text-stone-900 dark:text-zinc-400 dark:hover:text-zinc-100 rounded-lg hover:bg-stone-100 dark:hover:bg-zinc-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 pt-4">
          <div className="grid grid-cols-2 gap-1 p-1 bg-stone-100 dark:bg-zinc-800 rounded-lg">
            <button
              type="button"
              onClick={() => setTab('install')}
              className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                tab === 'install'
                  ? 'bg-white dark:bg-zinc-900 text-stone-900 dark:text-zinc-100 shadow-xs'
                  : 'text-stone-600 dark:text-zinc-400'
              }`}
            >
              1. Install Phone App
            </button>
            <button
              type="button"
              onClick={() => setTab('widget')}
              className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                tab === 'widget'
                  ? 'bg-white dark:bg-zinc-900 text-stone-900 dark:text-zinc-100 shadow-xs'
                  : 'text-stone-600 dark:text-zinc-400'
              }`}
            >
              2. Android Widgets &amp; APK
            </button>
          </div>
        </div>

        <div className="p-6 space-y-5 overflow-y-auto">
          {tab === 'install' ? (
            <>
              <div className="p-4 rounded-xl border border-stone-200 dark:border-zinc-800 bg-[#FAF9F6] dark:bg-zinc-800/40 space-y-3">
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
                      {isInstalled
                        ? 'LedgerLoop is running as a standalone app'
                        : 'Install LedgerLoop directly to your home screen'}
                    </h3>
                    <p className="text-xs text-stone-600 dark:text-zinc-400 leading-relaxed">
                      Launches full-screen with no browser bar, keeps every feature from the website, caches screens offline, and stays signed in so you only tap your Quick PIN.
                    </p>
                  </div>
                  {isInstalled && (
                    <CheckCircle2 className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                  )}
                </div>

                {!isInstalled && (
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    {canPromptInstall ? (
                      <button
                        type="button"
                        onClick={() => void onInstallApp()}
                        className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-700 dark:hover:bg-emerald-600 rounded-lg cursor-pointer"
                      >
                        <Download className="w-4 h-4" />
                        Install App Now
                      </button>
                    ) : isIos ? (
                      <p className="text-xs text-stone-700 dark:text-zinc-300 bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-700 rounded-lg px-3 py-2">
                        On iPhone/iPad Safari: tap <strong>Share</strong> then{' '}
                        <strong>Add to Home Screen</strong>.
                      </p>
                    ) : (
                      <p className="text-xs text-stone-700 dark:text-zinc-300 bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-700 rounded-lg px-3 py-2">
                        In Chrome on Android: tap <strong>⋮ Menu</strong> →{' '}
                        <strong>Install app</strong> (or <strong>Add to Home screen</strong>).
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl border border-stone-200 dark:border-zinc-800 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-stone-900 dark:text-zinc-100">
                    <ShieldCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                    Quick PIN on App Open
                  </div>
                  <p className="text-xs text-stone-500 dark:text-zinc-400">
                    {hasPin
                      ? 'Your Quick PIN is active. Reopening the phone app unlocks directly via PIN.'
                      : 'Set a 4–6 digit PIN in Settings so you never need to re-type your email password on your phone.'}
                  </p>
                  {!hasPin && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenSettings();
                      }}
                      className="text-xs font-semibold text-emerald-800 dark:text-emerald-400 hover:underline cursor-pointer"
                    >
                      Set up Quick PIN →
                    </button>
                  )}
                </div>

                <div className="p-3.5 rounded-xl border border-stone-200 dark:border-zinc-800 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-stone-900 dark:text-zinc-100">
                    <LayoutGrid className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                    App Icon Long-Press Shortcuts
                  </div>
                  <p className="text-xs text-stone-500 dark:text-zinc-400">
                    Long-press the LedgerLoop icon on Android to jump straight into Add Expense, Habits, or Investments.
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium text-stone-500 dark:text-zinc-400">
                  Test Android launcher deep links right now:
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onQuickNavigate('expense');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-stone-200 dark:border-zinc-700 rounded-lg hover:bg-stone-50 dark:hover:bg-zinc-800 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 text-emerald-700" />
                    Add Expense
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onQuickNavigate('habits');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-stone-200 dark:border-zinc-700 rounded-lg hover:bg-stone-50 dark:hover:bg-zinc-800 cursor-pointer"
                  >
                    <Flame className="w-3.5 h-3.5 text-amber-600" />
                    Habits
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onQuickNavigate('investments');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-stone-200 dark:border-zinc-700 rounded-lg hover:bg-stone-50 dark:hover:bg-zinc-800 cursor-pointer"
                  >
                    <Landmark className="w-3.5 h-3.5 text-stone-600 dark:text-zinc-300" />
                    Investments
                  </button>
                </div>
              </div>
            </>
          ) : (
            <>
              {/* Live Android Home-Screen Widget Preview */}
              <div className="space-y-2">
                <p className="text-xs font-medium text-stone-500 dark:text-zinc-400">
                  Android Home-Screen Widget Preview (4×2)
                </p>
                <div className="p-4 rounded-2xl bg-[#1C1917] text-stone-50 border border-stone-700 space-y-3 shadow-sm">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <BrandMark className="w-5 h-5" />
                      <span className="text-xs font-display font-semibold">LedgerLoop</span>
                    </div>
                    <span className="text-[11px] font-mono text-emerald-400">
                      {currentStreak}d streak · {Math.min(3, todayExpenseCount)}/3 check-ins
                    </span>
                  </div>

                  <div className="flex items-end justify-between gap-3">
                    <div>
                      <span className="text-[11px] text-stone-400 block">Spent this month</span>
                      <span className="text-xl font-mono tabular-nums font-semibold text-white">
                        {formatMoney(monthSpentCents, currency)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onQuickNavigate('expense');
                      }}
                      className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold bg-emerald-700 hover:bg-emerald-600 text-white rounded-lg cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Log Expense
                    </button>
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-xl border border-stone-200 dark:border-zinc-800 bg-[#FAF9F6] dark:bg-zinc-800/40 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-stone-900 dark:text-zinc-100">
                  <Terminal className="w-4 h-4 text-emerald-800 dark:text-emerald-400" />
                  Build Signed Android APK with Native Home-Screen Widget
                </div>
                <p className="text-xs text-stone-600 dark:text-zinc-400 leading-relaxed">
                  A complete Kotlin Android project is included in{' '}
                  <code className="px-1.5 py-0.5 rounded bg-stone-200/70 dark:bg-zinc-700 font-mono text-[11px]">
                    android-companion/
                  </code>{' '}
                  with <code className="font-mono text-[11px]">MainActivity.kt</code> (live WebView + JS widget sync bridge) and{' '}
                  <code className="font-mono text-[11px]">LedgerLoopWidgetProvider.kt</code> (home-screen widget + deep-link buttons).
                </p>
                <div className="p-3 rounded-lg bg-stone-900 text-stone-200 font-mono text-[11px] overflow-x-auto space-y-1">
                  <div>cd android-companion</div>
                  <div>./gradlew assembleRelease</div>
                  <div className="text-emerald-400"># Output: app/build/outputs/apk/release/app-release.apk</div>
                </div>
                <p className="text-[11px] text-stone-500 dark:text-zinc-400">
                  You can open <code className="font-mono">android-companion/</code> directly in Android Studio and click Build → Build APK(s), or install the web app directly from Chrome right now without Android Studio.
                </p>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
