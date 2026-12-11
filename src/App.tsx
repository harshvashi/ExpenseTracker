import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';
import {
  Award,
  Bell,
  CalendarCheck2,
  Check,
  Download,
  Flame,
  LayoutDashboard,
  ListOrdered,
  LogOut,
  Menu,
  Pencil,
  Plus,
  Search,
  Settings,
  Shield,
  Sparkles,
  Target,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import { auth, db, handleFirestoreError, OperationType, testConnection } from './firebase/config';
import {
  addTransaction,
  completeHabitToday,
  contributeToGoal,
  createGoal,
  createHabit,
  deleteGoal,
  deleteHabit,
  deleteNotification,
  deleteTransaction,
  ensureUserProfile,
  generateWeeklyDigest,
  markAllNotificationsRead,
  markNotificationRead,
  performDailyCheckin,
  seedStarterWorkspace,
  syncUnlockedBadges,
  updateHabitConfig,
  updateTransaction,
  updateUserSettings,
} from './firebase/ledgerService';
import { AuthScreen } from './components/AuthScreen';
import { BadgesAndRanksView } from './components/BadgesAndRanksView';
import { CashflowAndHabitChart, CategoryBreakdownList, ConsistencyHeatmap } from './components/Charts';
import { ErrorBoundary } from './components/ErrorBoundary';
import {
  ContributeGoalModal,
  GoalModal,
  HabitModal,
  SettingsModal,
  TransactionModal,
} from './components/Modals';
import { NotificationDrawer } from './components/NotificationDrawer';
import {
  CATEGORIES,
  formatMoney,
  getIsoWeekKey,
  getLevelProgress,
  getTodayIsoDate,
  type AppNotification,
  type Habit,
  type HabitLog,
  type SavingsGoal,
  type Transaction,
  type UnlockedBadge,
  type UserProfile,
} from './types/ledger';
import { escapeCsvCell } from './validation/schemas';

type NavView = 'overview' | 'transactions' | 'habits' | 'goals' | 'badges';

function LedgerWorkspace() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [habitLogs, setHabitLogs] = useState<HabitLog[]>([]);
  const [goals, setGoals] = useState<SavingsGoal[]>([]);
  const [badges, setBadges] = useState<UnlockedBadge[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  const [activeView, setActiveView] = useState<NavView>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [txModalOpen, setTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [habitModalOpen, setHabitModalOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [contributingGoal, setContributingGoal] = useState<SavingsGoal | null>(null);

  const [txSearch, setTxSearch] = useState('');
  const [txTypeFilter, setTxTypeFilter] = useState<'all' | 'expense' | 'income'>('all');
  const [txCategoryFilter, setTxCategoryFilter] = useState<string>('All');

  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [toast, setToast] = useState<{ title: string; detail?: string } | null>(null);

  function showToast(title: string, detail?: string) {
    setToast({ title, detail });
    window.setTimeout(() => {
      setToast((curr) => (curr?.title === title ? null : curr));
    }, 4500);
  }

  // Startup connection validation & Auth listener
  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        await ensureUserProfile(nextUser);
      } else {
        setProfile(null);
        setTransactions([]);
        setHabits([]);
        setHabitLogs([]);
        setGoals([]);
        setBadges([]);
        setNotifications([]);
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const uid = user?.uid || null;

  // Bounded Firestore real-time listeners gated on authReady && uid
  useEffect(() => {
    if (!authReady || !uid) return;

    const userPath = `users/${uid}`;
    const unsubUser = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) {
          setProfile(snap.data() as UserProfile);
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, userPath),
    );

    const txPath = `users/${uid}/transactions`;
    const unsubTx = onSnapshot(
      query(collection(db, 'users', uid, 'transactions'), orderBy('occurredOn', 'desc'), limit(100)),
      (snap) => {
        setTransactions(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Transaction, 'id'>) })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, txPath),
    );

    const habPath = `users/${uid}/habits`;
    const unsubHabits = onSnapshot(
      query(collection(db, 'users', uid, 'habits'), orderBy('createdAt', 'desc'), limit(40)),
      (snap) => {
        setHabits(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Habit, 'id'>) })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, habPath),
    );

    const logPath = `users/${uid}/habitLogs`;
    const unsubLogs = onSnapshot(
      query(collection(db, 'users', uid, 'habitLogs'), orderBy('completedOn', 'desc'), limit(60)),
      (snap) => {
        setHabitLogs(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<HabitLog, 'id'>) })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, logPath),
    );

    const goalPath = `users/${uid}/goals`;
    const unsubGoals = onSnapshot(
      query(collection(db, 'users', uid, 'goals'), orderBy('createdAt', 'desc'), limit(30)),
      (snap) => {
        setGoals(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SavingsGoal, 'id'>) })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, goalPath),
    );

    const badgePath = `users/${uid}/badges`;
    const unsubBadges = onSnapshot(
      query(collection(db, 'users', uid, 'badges'), limit(30)),
      (snap) => {
        setBadges(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<UnlockedBadge, 'id'>) })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, badgePath),
    );

    const notifPath = `users/${uid}/notifications`;
    const unsubNotifs = onSnapshot(
      query(collection(db, 'users', uid, 'notifications'), orderBy('createdAt', 'desc'), limit(30)),
      (snap) => {
        setNotifications(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AppNotification, 'id'>) })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, notifPath),
    );

    return () => {
      unsubUser();
      unsubTx();
      unsubHabits();
      unsubLogs();
      unsubGoals();
      unsubBadges();
      unsubNotifs();
    };
  }, [authReady, uid]);

  // Derived metrics
  const today = getTodayIsoDate();
  const currentMonth = today.slice(0, 7);

  const monthStats = useMemo(() => {
    const thisMonth = transactions.filter((t) => t.occurredOn.startsWith(currentMonth));
    const spentCents = thisMonth.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amountCents, 0);
    const incomeCents = thisMonth.filter((t) => t.type === 'income').reduce((s, t) => s + t.amountCents, 0);
    const essentialCents = thisMonth
      .filter((t) => t.type === 'expense' && t.isEssential)
      .reduce((s, t) => s + t.amountCents, 0);
    return {
      spentCents,
      incomeCents,
      netCents: incomeCents - spentCents,
      essentialCents,
      count: thisMonth.length,
    };
  }, [transactions, currentMonth]);

  const activeHabits = useMemo(() => habits.filter((h) => !h.archived), [habits]);
  const completedTodayCount = useMemo(
    () => activeHabits.filter((h) => h.lastCompletedOn === today).length,
    [activeHabits, today],
  );
  const unreadCount = useMemo(() => notifications.filter((n) => !n.isRead).length, [notifications]);
  const latestWeeklySummary = useMemo(
    () => notifications.find((n) => n.kind === 'weekly_summary') || null,
    [notifications],
  );

  const filteredTransactions = useMemo(() => {
    const q = txSearch.trim().toLowerCase();
    return transactions.filter((t) => {
      if (txTypeFilter !== 'all' && t.type !== txTypeFilter) return false;
      if (txCategoryFilter !== 'All' && t.category !== txCategoryFilter) return false;
      if (q && !t.merchant.toLowerCase().includes(q) && !t.note.toLowerCase().includes(q) && !t.category.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [transactions, txSearch, txTypeFilter, txCategoryFilter]);

  async function evaluateBadgesAfterAction() {
    if (!uid || !profile) return;
    const newly = await syncUnlockedBadges(
      uid,
      { profile, transactions, habits, habitLogs, goals },
      badges,
    );
    if (newly.length > 0) {
      showToast(`Badge Unlocked: ${newly[0]}`, newly.length > 1 ? `+${newly.length - 1} more badge` : 'Added to your Achievement Vault');
    }
  }

  async function handleDailyCheckin() {
    if (!uid || !profile) return;
    setBusyAction('checkin');
    try {
      const res = await performDailyCheckin(uid, profile);
      if (res.xpAwarded > 0) {
        showToast(
          `Daily Check-In Claimed (+${res.xpAwarded} XP)`,
          res.usedFreeze
            ? `Streak Freeze saved your ${res.newStreak}-day streak!`
            : `Active streak: ${res.newStreak} ${res.newStreak === 1 ? 'day' : 'days'}`,
        );
      }
      await evaluateBadgesAfterAction();
    } finally {
      setBusyAction(null);
    }
  }

  async function handleCompleteHabit(habit: Habit) {
    if (!uid || !profile || habit.lastCompletedOn === today) return;
    setBusyAction(`habit_${habit.id}`);
    try {
      const res = await completeHabitToday(uid, profile, habit, goals);
      if (res.completedGoalTitle) {
        showToast(
          `Milestone Reached: ${res.completedGoalTitle}`,
          `Unlocked "${res.rewardUnlocked}" & +${res.xpEarned} XP`,
        );
      } else {
        showToast(
          `Habit Done: ${habit.title} (+${res.xpEarned} XP)`,
          res.savedCents > 0
            ? `${formatMoney(res.savedCents, profile.currency)} swept toward your savings goal`
            : 'Habit streak extended',
        );
      }
      await evaluateBadgesAfterAction();
    } finally {
      setBusyAction(null);
    }
  }

  async function handleContributeGoal(goal: SavingsGoal, amountCents: number) {
    if (!uid || !profile) return;
    const res = await contributeToGoal(uid, profile, goal, amountCents);
    if (res.reached) {
      showToast(
        `Milestone Completed: ${goal.title}`,
        `Reward Unlocked: ${res.rewardUnlocked} (+${res.xpEarned} XP)`,
      );
    } else {
      showToast(`Deposited ${formatMoney(amountCents, profile.currency)}`, `+${res.xpEarned} XP toward ${goal.title}`);
    }
    await evaluateBadgesAfterAction();
  }

  async function handleSeedStarter() {
    if (!uid || !profile || profile.demoSeeded) return;
    setBusyAction('seed');
    try {
      await seedStarterWorkspace(uid, profile);
      showToast('Sample Financial Data Added', '4 transactions, 2 linked habits, 2 goals, and a weekly digest.');
    } finally {
      setBusyAction(null);
    }
  }

  async function handleGenerateDigest(focusNote?: string) {
    if (!uid || !profile) return;
    setBusyAction('digest');
    try {
      const res = await generateWeeklyDigest(uid, profile, transactions, habitLogs, focusNote);
      if (res.rateLimited) {
        showToast(
          `Weekly Digest Saved (${getIsoWeekKey()})`,
          'AI coaching is temporarily rate-limited; metric summary generated instead.',
        );
      } else {
        showToast(`Weekly Digest Generated (${getIsoWeekKey()})`, 'Open Notifications to inspect your 7-day breakdown.');
      }
    } finally {
      setBusyAction(null);
    }
  }

  function exportCsv() {
    if (transactions.length === 0) return;
    const header = 'Date,Type,Merchant,Category,Amount,Essential,Note\n';
    const rows = transactions
      .map((t) => {
        const amt = (t.amountCents / 100).toFixed(2);
        return [
          escapeCsvCell(t.occurredOn),
          escapeCsvCell(t.type),
          escapeCsvCell(t.merchant),
          escapeCsvCell(t.category),
          escapeCsvCell(amt),
          escapeCsvCell(t.isEssential ? 'Yes' : 'No'),
          escapeCsvCell(t.note),
        ].join(',');
      })
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ledgerloop-export-${today}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-sm font-medium text-slate-500">Loading LedgerLoop workspace...</div>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  if (!profile) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-sm font-medium text-slate-500">Syncing encrypted profile...</div>
      </div>
    );
  }

  const levelInfo = getLevelProgress(profile.xp);
  const budgetPct =
    profile.monthlyBudgetCents > 0
      ? Math.round((monthStats.spentCents / profile.monthlyBudgetCents) * 100)
      : 0;
  const checkedInToday = profile.lastCheckinDate === today;

  const navItems: Array<{ id: NavView; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'transactions', label: 'Transactions', icon: ListOrdered },
    { id: 'habits', label: 'Habits & Streaks', icon: Flame },
    { id: 'goals', label: 'Savings Goals', icon: Target },
    { id: 'badges', label: 'Badges & Ranks', icon: Trophy },
  ];

  const viewTitle = navItems.find((i) => i.id === activeView)?.label || 'Overview';

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar (260px) */}
      <aside className="hidden lg:flex lg:w-[260px] lg:flex-col bg-white border-r border-slate-200 shrink-0">
        <div className="px-6 py-5 border-b border-slate-200">
          <span className="text-lg font-display font-bold tracking-tight text-slate-900">
            LedgerLoop
          </span>
        </div>

        <nav className="flex-1 p-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Compact Level & Account Footer */}
        <div className="p-4 border-t border-slate-200 space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-900">
                Lv.{levelInfo.level} {levelInfo.rankTitle}
              </span>
              <span className="font-mono tabular-nums text-emerald-700">{profile.xp} XP</span>
            </div>
            <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-600 rounded-full transition-all duration-300"
                style={{ width: `${Math.max(4, levelInfo.pct)}%` }}
              />
            </div>
            <p className="text-[11px] text-slate-500 font-mono tabular-nums">
              {profile.streakFreezes} streak freeze{profile.streakFreezes === 1 ? '' : 's'} ready
            </p>
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900 truncate">{profile.displayName}</p>
              <p className="text-[11px] text-slate-500 truncate">{profile.email}</p>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                aria-label="Workspace settings"
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100 cursor-pointer"
              >
                <Settings className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => signOut(auth)}
                aria-label="Sign out"
                className="p-1.5 text-slate-500 hover:text-red-600 rounded-md hover:bg-slate-100 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex bg-slate-900/35">
          <div className="w-64 bg-white h-full border-r border-slate-200 flex flex-col p-4">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
              <span className="text-lg font-display font-bold text-slate-900">LedgerLoop</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 py-4 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveView(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg ${
                      active ? 'bg-slate-900 text-white' : 'text-slate-600'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="pt-3 border-t border-slate-200 flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setSettingsOpen(true);
                }}
                className="text-xs font-medium text-slate-700"
              >
                Preferences
              </button>
              <button
                type="button"
                onClick={() => signOut(auth)}
                className="text-xs font-medium text-red-600"
              >
                Sign Out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract: Single row, 3 zones */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-slate-200 px-4 sm:px-8 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm truncate">
              <span className="text-slate-400 hidden sm:inline">Workspace</span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <h1 className="font-display font-semibold text-slate-900 truncate">{viewTitle}</h1>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <div className="hidden sm:flex items-center gap-3 text-xs font-mono tabular-nums text-slate-600">
              <span className="inline-flex items-center gap-1.5 text-amber-700 font-semibold">
                <Flame className="w-4 h-4" />
                {profile.currentStreak}d streak
              </span>
              <span className="text-slate-300">|</span>
              <span>{profile.xp.toLocaleString()} XP</span>
            </div>

            <button
              type="button"
              onClick={() => setNotifOpen(true)}
              aria-label="Open notifications and weekly digests"
              className="relative p-2 text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-emerald-700 text-white text-[10px] font-mono font-semibold flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setEditingTx(null);
                setTxModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Log Entry</span>
            </button>
          </div>
        </header>

        {/* Live Action Toast */}
        {toast && (
          <div className="fixed bottom-5 right-5 z-50 max-w-sm bg-slate-900 text-white rounded-xl px-4 py-3 border border-slate-800 shadow-lg flex items-start gap-3">
            <Sparkles className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold">{toast.title}</p>
              {toast.detail && <p className="text-[11px] text-slate-300 mt-0.5">{toast.detail}</p>}
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Dismiss notification"
              className="text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <main className="flex-1 w-full max-w-[1220px] mx-auto px-4 sm:px-8 py-7 space-y-7">
          {/* OVERVIEW */}
          {activeView === 'overview' && (
            <>
              {/* Optional One-Time Starter Workspace Banner */}
              {!profile.demoSeeded && transactions.length === 0 && habits.length === 0 && (
                <section className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h2 className="text-sm font-display font-semibold text-slate-900">
                      Welcome to LedgerLoop, {profile.displayName}
                    </h2>
                    <p className="text-xs text-slate-600 mt-1">
                      Start logging your own expenses and habits, or load a starter financial workspace to explore streaks, habit-to-goal sweeps, and weekly digests immediately.
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <button
                      type="button"
                      onClick={handleSeedStarter}
                      disabled={busyAction === 'seed'}
                      className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
                    >
                      {busyAction === 'seed' ? 'Populating...' : 'Load Starter Workspace'}
                    </button>
                  </div>
                </section>
              )}

              {/* Daily Habit & Check-In Momentum Strip */}
              <section className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-start sm:items-center gap-4">
                  <div className="w-11 h-11 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0">
                    <Flame className="w-5 h-5 text-amber-600" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-slate-900">
                        {profile.currentStreak}-Day Consistency Streak
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Best: {profile.longestStreak}d</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1">
                        <Shield className="w-3.5 h-3.5 text-slate-500" />
                        {profile.streakFreezes} freeze{profile.streakFreezes === 1 ? '' : 's'}
                      </span>
                    </div>
                    <p className="text-sm text-slate-600 mt-1">
                      {checkedInToday
                        ? `Checked in today · ${completedTodayCount} of ${activeHabits.length} daily habits completed.`
                        : 'Claim your daily check-in (+15 XP + streak multiplier) or log an entry to extend your streak.'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  {checkedInToday ? (
                    <span className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg whitespace-nowrap">
                      <CalendarCheck2 className="w-4 h-4" />
                      Checked In Today
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={handleDailyCheckin}
                      disabled={busyAction === 'checkin'}
                      className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
                    >
                      <CalendarCheck2 className="w-4 h-4" />
                      {busyAction === 'checkin' ? 'Claiming...' : 'Claim Daily Check-In'}
                    </button>
                  )}
                </div>
              </section>

              {/* 4-Column KPI Strip */}
              <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs font-medium text-slate-500">Monthly Spend</p>
                  <p className="text-2xl font-mono tabular-nums font-semibold text-slate-900 mt-2">
                    {formatMoney(monthStats.spentCents, profile.currency)}
                  </p>
                  <p
                    className={`text-xs font-mono tabular-nums mt-2 ${
                      budgetPct > 100
                        ? 'text-red-600'
                        : budgetPct > 85
                          ? 'text-amber-600'
                          : 'text-emerald-700'
                    }`}
                  >
                    {budgetPct}% of {formatMoney(profile.monthlyBudgetCents, profile.currency, true)} budget
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs font-medium text-slate-500">Monthly Net Cashflow</p>
                  <p
                    className={`text-2xl font-mono tabular-nums font-semibold mt-2 ${
                      monthStats.netCents >= 0 ? 'text-emerald-700' : 'text-red-600'
                    }`}
                  >
                    {monthStats.netCents >= 0 ? '+' : ''}
                    {formatMoney(monthStats.netCents, profile.currency)}
                  </p>
                  <p className="text-xs font-mono tabular-nums text-slate-500 mt-2">
                    Income {formatMoney(monthStats.incomeCents, profile.currency, true)}
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs font-medium text-slate-500">Habit Savings Swept</p>
                  <p className="text-2xl font-mono tabular-nums font-semibold text-slate-900 mt-2">
                    {formatMoney(profile.totalHabitSavedCents, profile.currency)}
                  </p>
                  <p className="text-xs font-mono tabular-nums text-emerald-700 mt-2">
                    {profile.totalHabitsCompleted} total habits completed
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs font-medium text-slate-500">Rank &amp; XP</p>
                  <p className="text-2xl font-mono tabular-nums font-semibold text-slate-900 mt-2">
                    Level {levelInfo.level}
                  </p>
                  <p className="text-xs text-slate-500 mt-2">
                    {levelInfo.rankTitle} · {levelInfo.xpNeeded} XP to next
                  </p>
                </div>
              </section>

              {/* Main 2-Column Workspace Grid */}
              <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Left 7 cols: Cashflow Chart + Today's Habit Checklist */}
                <div className="lg:col-span-7 space-y-6">
                  <div className="bg-white border border-slate-200 rounded-xl p-6">
                    <div className="flex items-center justify-between gap-4 mb-5">
                      <div>
                        <h2 className="text-base font-display font-semibold text-slate-900">
                          14-Day Spend Pace &amp; Habit Momentum
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Hover or focus any day to inspect daily spending vs. budget pace
                        </p>
                      </div>
                    </div>
                    <CashflowAndHabitChart
                      transactions={transactions}
                      habitLogs={habitLogs}
                      monthlyBudgetCents={profile.monthlyBudgetCents}
                      currency={profile.currency}
                    />
                  </div>

                  {/* Today's Financial Habits Quick Checkoff */}
                  <div className="bg-white border border-slate-200 rounded-xl p-6">
                    <div className="flex items-center justify-between gap-4 mb-4">
                      <div>
                        <h2 className="text-base font-display font-semibold text-slate-900">
                          Today’s Financial Habits
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Complete habits to earn XP and sweep savings into linked milestones
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingHabit(null);
                          setHabitModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add Habit
                      </button>
                    </div>

                    {activeHabits.length === 0 ? (
                      <div className="py-8 text-center border border-dashed border-slate-200 rounded-lg">
                        <p className="text-sm font-medium text-slate-700">No active financial habits yet</p>
                        <p className="text-xs text-slate-500 mt-1 mb-3">
                          Create a daily no-spend or receipt-logging habit linked to a savings goal.
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingHabit(null);
                            setHabitModalOpen(true);
                          }}
                          className="px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 cursor-pointer"
                        >
                          Create First Habit
                        </button>
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-100">
                        {activeHabits.map((habit) => {
                          const doneToday = habit.lastCompletedOn === today;
                          const linkedGoal = goals.find((g) => g.id === habit.linkedGoalId);
                          const isBusy = busyAction === `habit_${habit.id}`;
                          return (
                            <div
                              key={habit.id}
                              className="py-3.5 flex items-center justify-between gap-4"
                            >
                              <div className="flex items-start gap-3 min-w-0">
                                <button
                                  type="button"
                                  disabled={doneToday || isBusy}
                                  onClick={() => handleCompleteHabit(habit)}
                                  aria-label={`Complete ${habit.title}`}
                                  className={`mt-0.5 w-6 h-6 rounded-md border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                                    doneToday
                                      ? 'bg-emerald-600 border-emerald-600 text-white'
                                      : 'border-slate-300 hover:border-emerald-600 bg-white'
                                  }`}
                                >
                                  {doneToday && <Check className="w-3.5 h-3.5" />}
                                </button>
                                <div className="min-w-0">
                                  <p
                                    className={`text-sm font-medium ${
                                      doneToday ? 'line-through text-slate-400' : 'text-slate-900'
                                    }`}
                                  >
                                    {habit.title}
                                  </p>
                                  <p className="text-xs text-slate-500 mt-0.5 truncate">
                                    {habit.currentStreak}d streak · +{habit.xpReward} XP
                                    {habit.estimatedSaveCents > 0 &&
                                      ` · Saves ${formatMoney(habit.estimatedSaveCents, profile.currency, true)}`}
                                    {linkedGoal && ` → ${linkedGoal.title}`}
                                  </p>
                                </div>
                              </div>

                              <button
                                type="button"
                                disabled={doneToday || isBusy}
                                onClick={() => handleCompleteHabit(habit)}
                                className={`px-3 py-1.5 text-xs font-medium rounded-lg shrink-0 whitespace-nowrap transition-colors ${
                                  doneToday
                                    ? 'text-emerald-700 bg-emerald-50 cursor-default'
                                    : 'text-slate-700 border border-slate-200 hover:bg-slate-50 cursor-pointer'
                                }`}
                              >
                                {doneToday ? 'Done' : isBusy ? 'Saving...' : 'Check Off'}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                {/* Right 5 cols: Active Savings Milestones, Weekly Digest Preview, Category Pace */}
                <div className="lg:col-span-5 space-y-6">
                  <div className="bg-white border border-slate-200 rounded-xl p-6">
                    <div className="flex items-center justify-between gap-4 mb-4">
                      <div>
                        <h2 className="text-base font-display font-semibold text-slate-900">
                          Savings Milestones
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Reach 100% to unlock custom rewards &amp; bonus XP
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setGoalModalOpen(true)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        New Goal
                      </button>
                    </div>

                    {goals.length === 0 ? (
                      <div className="py-6 text-center border border-dashed border-slate-200 rounded-lg">
                        <p className="text-sm font-medium text-slate-700">No savings milestones yet</p>
                        <p className="text-xs text-slate-500 mt-1 mb-3">
                          Set a savings target paired with a gamified reward.
                        </p>
                        <button
                          type="button"
                          onClick={() => setGoalModalOpen(true)}
                          className="px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg cursor-pointer"
                        >
                          Create First Goal
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-5">
                        {goals.slice(0, 3).map((goal) => {
                          const pct = Math.min(
                            100,
                            Math.round((goal.currentCents / Math.max(1, goal.targetCents)) * 100),
                          );
                          const isCompleted = goal.status === 'completed';
                          return (
                            <div key={goal.id} className="space-y-2 pb-4 border-b border-slate-100 last:border-b-0 last:pb-0">
                              <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                  <p className="text-sm font-semibold text-slate-900 truncate">
                                    {goal.title}
                                  </p>
                                  <p className="text-xs text-slate-500 mt-0.5 truncate">
                                    Reward: {goal.rewardTitle} · +{goal.xpBonus} XP
                                  </p>
                                </div>
                                {!isCompleted ? (
                                  <button
                                    type="button"
                                    onClick={() => setContributingGoal(goal)}
                                    className="px-2.5 py-1 text-xs font-medium text-emerald-700 border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100 rounded-md shrink-0 whitespace-nowrap cursor-pointer"
                                  >
                                    + Deposit
                                  </button>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 shrink-0">
                                    <Trophy className="w-3.5 h-3.5" />
                                    Claimed
                                  </span>
                                )}
                              </div>

                              <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all duration-300 ${
                                    isCompleted ? 'bg-emerald-600' : 'bg-slate-900'
                                  }`}
                                  style={{ width: `${Math.max(3, pct)}%` }}
                                />
                              </div>

                              <div className="flex items-center justify-between text-xs font-mono tabular-nums text-slate-500">
                                <span>
                                  {formatMoney(goal.currentCents, profile.currency, true)} /{' '}
                                  {formatMoney(goal.targetCents, profile.currency, true)}
                                </span>
                                <span>{pct}%</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Weekly Summary Digest Card */}
                  <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <h2 className="text-base font-display font-semibold text-slate-900">
                        Weekly Summary Digest
                      </h2>
                      <button
                        type="button"
                        onClick={() => handleGenerateDigest()}
                        disabled={busyAction === 'digest'}
                        className="text-xs font-medium text-emerald-700 hover:text-emerald-800 cursor-pointer whitespace-nowrap"
                      >
                        {busyAction === 'digest' ? 'Refreshing...' : 'Refresh Digest'}
                      </button>
                    </div>

                    {latestWeeklySummary ? (
                      <div className="space-y-3">
                        <p className="text-xs font-mono tabular-nums text-slate-500">
                          {latestWeeklySummary.title}
                        </p>
                        <p className="text-xs text-slate-600 leading-relaxed">
                          {latestWeeklySummary.body}
                        </p>
                        <div className="pt-3 border-t border-slate-100 grid grid-cols-3 gap-2 text-xs">
                          <div>
                            <span className="text-slate-500 block">7d Spend</span>
                            <span className="font-mono tabular-nums font-semibold text-slate-900">
                              {formatMoney(latestWeeklySummary.spentCents, profile.currency, true)}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-500 block">Saved</span>
                            <span className="font-mono tabular-nums font-semibold text-emerald-700">
                              {formatMoney(latestWeeklySummary.savedCents, profile.currency, true)}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-500 block">Habits</span>
                            <span className="font-mono tabular-nums font-semibold text-slate-900">
                              {latestWeeklySummary.habitsCount}
                            </span>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="py-3 space-y-2">
                        <p className="text-xs text-slate-600">
                          Generate an automated 7-day breakdown of spending pace, habit streaks, and net savings.
                        </p>
                        <button
                          type="button"
                          onClick={() => handleGenerateDigest()}
                          disabled={busyAction === 'digest'}
                          className="px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer"
                        >
                          Generate First Digest
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Category Spending Pacing */}
                  <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                    <h2 className="text-base font-display font-semibold text-slate-900">
                      This Month by Category
                    </h2>
                    <CategoryBreakdownList transactions={transactions} currency={profile.currency} />
                  </div>
                </div>
              </section>

              {/* Recent Ledger Entries */}
              <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
                  <h2 className="text-base font-display font-semibold text-slate-900">
                    Recent Ledger Entries
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveView('transactions')}
                    className="text-xs font-medium text-emerald-700 hover:text-emerald-800 cursor-pointer"
                  >
                    View all transactions
                  </button>
                </div>
                {transactions.length === 0 ? (
                  <div className="p-8 text-center">
                    <p className="text-sm font-medium text-slate-700">Your ledger is empty</p>
                    <p className="text-xs text-slate-500 mt-1 mb-4">
                      Log your first expense or income entry to earn +15 XP and unlock your starter badge.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingTx(null);
                        setTxModalOpen(true);
                      }}
                      className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg cursor-pointer"
                    >
                      Log First Entry
                    </button>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 text-[11px] font-medium text-slate-500">
                          <th className="py-2.5 px-6">Merchant / Source</th>
                          <th className="py-2.5 px-4">Category</th>
                          <th className="py-2.5 px-4">Date</th>
                          <th className="py-2.5 px-6 text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-sm">
                        {transactions.slice(0, 6).map((tx) => (
                          <tr key={tx.id} className="hover:bg-slate-50/80 transition-colors">
                            <td className="py-2.5 px-6">
                              <span className="font-medium text-slate-900 block">{tx.merchant}</span>
                              {tx.note && <span className="text-xs text-slate-500">{tx.note}</span>}
                            </td>
                            <td className="py-2.5 px-4 text-xs text-slate-600">
                              {tx.category} · {tx.isEssential ? 'Essential' : 'Discretionary'}
                            </td>
                            <td className="py-2.5 px-4 text-xs font-mono tabular-nums text-slate-500">
                              {tx.occurredOn}
                            </td>
                            <td
                              className={`py-2.5 px-6 text-right font-mono tabular-nums font-semibold ${
                                tx.type === 'income' ? 'text-emerald-700' : 'text-slate-900'
                              }`}
                            >
                              {tx.type === 'income' ? '+' : '-'}
                              {formatMoney(tx.amountCents, profile.currency)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          )}

          {/* TRANSACTIONS VIEW */}
          {activeView === 'transactions' && (
            <div className="space-y-6">
              <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-3 flex-1">
                  <div className="relative flex-1 min-w-[200px] max-w-xs">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={txSearch}
                      onChange={(e) => setTxSearch(e.target.value)}
                      placeholder="Search merchant or note..."
                      className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
                    />
                  </div>

                  <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                    {(['all', 'expense', 'income'] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setTxTypeFilter(t)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize cursor-pointer ${
                          txTypeFilter === t ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>

                  <select
                    value={txCategoryFilter}
                    onChange={(e) => setTxCategoryFilter(e.target.value)}
                    className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="All">All Categories</option>
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={exportCsv}
                    disabled={transactions.length === 0}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer disabled:opacity-50"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export CSV
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingTx(null);
                      setTxModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Log Entry
                  </button>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                {filteredTransactions.length === 0 ? (
                  <div className="p-10 text-center space-y-2">
                    <p className="text-sm font-medium text-slate-700">No matching transactions</p>
                    <p className="text-xs text-slate-500">
                      Adjust your search filters or log a new expense/income entry.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 text-[11px] font-medium text-slate-500">
                          <th className="py-3 px-6">Merchant / Source</th>
                          <th className="py-3 px-4">Category &amp; Classification</th>
                          <th className="py-3 px-4">Date</th>
                          <th className="py-3 px-4 text-right">Amount</th>
                          <th className="py-3 px-6 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-sm">
                        {filteredTransactions.map((tx) => (
                          <tr key={tx.id} className="hover:bg-slate-50/80 transition-colors">
                            <td className="py-2.5 px-6">
                              <span className="font-medium text-slate-900 block">{tx.merchant}</span>
                              {tx.note && <span className="text-xs text-slate-500">{tx.note}</span>}
                            </td>
                            <td className="py-2.5 px-4 text-xs text-slate-600">
                              {tx.category} · {tx.type === 'income' ? 'Inflow' : tx.isEssential ? 'Essential' : 'Discretionary'}
                            </td>
                            <td className="py-2.5 px-4 text-xs font-mono tabular-nums text-slate-500">
                              {tx.occurredOn}
                            </td>
                            <td
                              className={`py-2.5 px-4 text-right font-mono tabular-nums font-semibold ${
                                tx.type === 'income' ? 'text-emerald-700' : 'text-slate-900'
                              }`}
                            >
                              {tx.type === 'income' ? '+' : '-'}
                              {formatMoney(tx.amountCents, profile.currency)}
                            </td>
                            <td className="py-2.5 px-6 text-right">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  aria-label={`Edit ${tx.merchant}`}
                                  onClick={() => {
                                    setEditingTx(tx);
                                    setTxModalOpen(true);
                                  }}
                                  className="p-1.5 text-slate-400 hover:text-slate-900 rounded hover:bg-slate-100 cursor-pointer"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  aria-label={`Delete ${tx.merchant}`}
                                  onClick={() => deleteTransaction(uid!, tx.id)}
                                  className="p-1.5 text-slate-400 hover:text-red-600 rounded hover:bg-slate-100 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* HABITS & STREAKS VIEW */}
          {activeView === 'habits' && (
            <div className="space-y-6">
              <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                  <div>
                    <h2 className="text-base font-display font-semibold text-slate-900">
                      Consistency &amp; Streak Architecture
                    </h2>
                    <p className="text-xs text-slate-500 mt-1">
                      Habits reinforce daily ledger awareness and sweep real savings into goals.
                    </p>
                  </div>

                  <div className="grid grid-cols-3 gap-4 py-4 border-y border-slate-100">
                    <div>
                      <span className="text-xs text-slate-500 block">Current Streak</span>
                      <span className="text-xl font-mono tabular-nums font-semibold text-amber-600">
                        {profile.currentStreak}d
                      </span>
                    </div>
                    <div>
                      <span className="text-xs text-slate-500 block">Longest Streak</span>
                      <span className="text-xl font-mono tabular-nums font-semibold text-slate-900">
                        {profile.longestStreak}d
                      </span>
                    </div>
                    <div>
                      <span className="text-xs text-slate-500 block">Freezes</span>
                      <span className="text-xl font-mono tabular-nums font-semibold text-emerald-700">
                        {profile.streakFreezes}
                      </span>
                    </div>
                  </div>

                  <ConsistencyHeatmap habitLogs={habitLogs} transactions={transactions} />
                </div>

                <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <h2 className="text-base font-display font-semibold text-slate-900">
                        Active Financial Habits
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {completedTodayCount} of {activeHabits.length} completed today
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingHabit(null);
                        setHabitModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      New Habit
                    </button>
                  </div>

                  {activeHabits.length === 0 ? (
                    <div className="py-10 text-center border border-dashed border-slate-200 rounded-lg">
                      <p className="text-sm font-medium text-slate-700">No habits configured</p>
                      <p className="text-xs text-slate-500 mt-1">
                        Add daily money habits like packing lunch or reviewing receipts.
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {activeHabits.map((habit) => {
                        const doneToday = habit.lastCompletedOn === today;
                        const linkedGoal = goals.find((g) => g.id === habit.linkedGoalId);
                        return (
                          <div key={habit.id} className="py-4 flex items-start justify-between gap-4">
                            <div className="space-y-1 min-w-0">
                              <div className="flex items-center gap-2.5">
                                <h3 className="text-sm font-semibold text-slate-900">{habit.title}</h3>
                                <span className="text-xs font-mono tabular-nums text-amber-700">
                                  {habit.currentStreak}d streak
                                </span>
                              </div>
                              {habit.description && (
                                <p className="text-xs text-slate-600">{habit.description}</p>
                              )}
                              <p className="text-xs text-slate-500 font-mono tabular-nums">
                                {habit.frequency} · +{habit.xpReward} XP ·{' '}
                                {habit.estimatedSaveCents > 0
                                  ? `Sweeps ${formatMoney(habit.estimatedSaveCents, profile.currency, true)}`
                                  : 'Awareness habit'}
                                {linkedGoal ? ` → ${linkedGoal.title}` : ''}
                              </p>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                disabled={doneToday || busyAction === `habit_${habit.id}`}
                                onClick={() => handleCompleteHabit(habit)}
                                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                                  doneToday
                                    ? 'bg-emerald-50 text-emerald-700 cursor-default'
                                    : 'bg-slate-900 text-white hover:bg-slate-800'
                                }`}
                              >
                                {doneToday ? 'Completed' : 'Complete Today'}
                              </button>
                              <button
                                type="button"
                                aria-label={`Edit ${habit.title}`}
                                onClick={() => {
                                  setEditingHabit(habit);
                                  setHabitModalOpen(true);
                                }}
                                className="p-1.5 text-slate-400 hover:text-slate-900 rounded hover:bg-slate-100 cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label={`Delete ${habit.title}`}
                                onClick={() => deleteHabit(uid!, habit.id)}
                                className="p-1.5 text-slate-400 hover:text-red-600 rounded hover:bg-slate-100 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </section>
            </div>
          )}

          {/* SAVINGS GOALS VIEW */}
          {activeView === 'goals' && (
            <div className="space-y-6">
              <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-display font-semibold text-slate-900">
                    Savings Goals &amp; Milestone Rewards
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Every completed goal unlocks its custom reward, bonus XP, and +1 Streak Freeze.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setGoalModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  New Milestone
                </button>
              </div>

              {goals.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
                  <Target className="w-8 h-8 text-slate-300 mx-auto" />
                  <p className="text-sm font-medium text-slate-700">No savings milestones created yet</p>
                  <p className="text-xs text-slate-500">
                    Create a target vault and pair it with daily habits to automate progress.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {goals.map((goal) => {
                    const pct = Math.min(
                      100,
                      Math.round((goal.currentCents / Math.max(1, goal.targetCents)) * 100),
                    );
                    const isCompleted = goal.status === 'completed';
                    const linkedHabits = activeHabits.filter((h) => h.linkedGoalId === goal.id);

                    return (
                      <div
                        key={goal.id}
                        className={`bg-white border rounded-xl p-6 space-y-4 ${
                          isCompleted ? 'border-emerald-300' : 'border-slate-200'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div className="min-w-0">
                            <p className="text-xs text-slate-500">
                              {isCompleted ? 'Milestone Completed' : 'Active Vault'} · +{goal.xpBonus} XP Bonus
                              {goal.deadline ? ` · Target ${goal.deadline}` : ''}
                            </p>
                            <h3 className="text-lg font-display font-semibold text-slate-900 mt-1 truncate">
                              {goal.title}
                            </h3>
                          </div>
                          <button
                            type="button"
                            aria-label={`Delete ${goal.title}`}
                            onClick={() => deleteGoal(uid!, goal.id)}
                            className="p-1.5 text-slate-400 hover:text-red-600 rounded hover:bg-slate-100 cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="space-y-2">
                          <div className="flex items-baseline justify-between text-sm font-mono tabular-nums">
                            <span className="font-semibold text-slate-900">
                              {formatMoney(goal.currentCents, profile.currency)}
                            </span>
                            <span className="text-xs text-slate-500">
                              of {formatMoney(goal.targetCents, profile.currency)} ({pct}%)
                            </span>
                          </div>
                          <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${
                                isCompleted ? 'bg-emerald-600' : 'bg-slate-900'
                              }`}
                              style={{ width: `${Math.max(3, pct)}%` }}
                            />
                          </div>
                        </div>

                        <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-4">
                          <div className="min-w-0">
                            <span className="text-[11px] text-slate-500 block">
                              {isCompleted ? 'Reward Unlocked' : 'Milestone Reward'}
                            </span>
                            <span className="text-xs font-semibold text-slate-900 truncate block">
                              {goal.rewardTitle}
                            </span>
                            {linkedHabits.length > 0 && (
                              <span className="text-[11px] text-emerald-700 block mt-0.5">
                                Fed by {linkedHabits.length} linked habit{linkedHabits.length === 1 ? '' : 's'}
                              </span>
                            )}
                          </div>

                          {!isCompleted ? (
                            <button
                              type="button"
                              onClick={() => setContributingGoal(goal)}
                              className="px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg shrink-0 cursor-pointer"
                            >
                              + Add Deposit
                            </button>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 shrink-0">
                              <Award className="w-4 h-4" />
                              Reward Claimed
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* BADGES & RANKS VIEW */}
          {activeView === 'badges' && (
            <BadgesAndRanksView
              context={{ profile, transactions, habits, habitLogs, goals }}
              unlockedBadges={badges}
            />
          )}
        </main>
      </div>

      {/* Drawers & Modals */}
      <NotificationDrawer
        open={notifOpen}
        onClose={() => setNotifOpen(false)}
        notifications={notifications}
        currency={profile.currency}
        busyDigest={busyAction === 'digest'}
        onGenerateDigest={handleGenerateDigest}
        onMarkRead={(id) => markNotificationRead(uid!, id)}
        onMarkAllRead={() => markAllNotificationsRead(uid!, notifications)}
        onDelete={(id) => deleteNotification(uid!, id)}
      />

      <TransactionModal
        key={editingTx?.id || (txModalOpen ? 'new-tx' : 'closed-tx')}
        open={txModalOpen}
        editing={editingTx}
        currency={profile.currency}
        onClose={() => {
          setTxModalOpen(false);
          setEditingTx(null);
        }}
        onSave={async (payload) => {
          if (!uid) return;
          if (editingTx) {
            await updateTransaction(uid, editingTx.id, payload);
            showToast('Ledger Entry Updated');
          } else {
            const res = await addTransaction(uid, profile, payload);
            showToast('Entry Logged', `+${res.xpEarned} XP · Streak active`);
            await evaluateBadgesAfterAction();
          }
        }}
      />

      <HabitModal
        key={editingHabit?.id || (habitModalOpen ? 'new-hab' : 'closed-hab')}
        open={habitModalOpen}
        editing={editingHabit}
        goals={goals}
        currency={profile.currency}
        onClose={() => {
          setHabitModalOpen(false);
          setEditingHabit(null);
        }}
        onSave={async (payload) => {
          if (!uid) return;
          if (editingHabit) {
            await updateHabitConfig(uid, editingHabit.id, {
              ...payload,
              archived: editingHabit.archived,
            });
            showToast('Habit Updated');
          } else {
            await createHabit(uid, payload);
            showToast('Financial Habit Created', 'Check it off daily to build streaks and sweep savings.');
          }
        }}
      />

      <GoalModal
        key={goalModalOpen ? 'open-goal' : 'closed-goal'}
        open={goalModalOpen}
        currency={profile.currency}
        onClose={() => setGoalModalOpen(false)}
        onSave={async (payload) => {
          if (!uid) return;
          await createGoal(uid, payload);
          showToast('Savings Milestone Created', `Reach 100% to unlock "${payload.rewardTitle}"`);
        }}
      />

      <ContributeGoalModal
        key={contributingGoal?.id || 'closed-contrib'}
        goal={contributingGoal}
        currency={profile.currency}
        onClose={() => setContributingGoal(null)}
        onContribute={handleContributeGoal}
      />

      <SettingsModal
        key={settingsOpen ? 'open-settings' : 'closed-settings'}
        open={settingsOpen}
        profile={profile}
        onClose={() => setSettingsOpen(false)}
        onSave={async (payload) => {
          if (!uid) return;
          await updateUserSettings(uid, payload);
          showToast('Preferences Saved');
        }}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <LedgerWorkspace />
    </ErrorBoundary>
  );
}
