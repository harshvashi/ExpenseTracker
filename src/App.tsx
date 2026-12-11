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
  BellRing,
  CalendarCheck2,
  Check,
  Compass,
  Download,
  Flame,
  Globe2,
  Landmark,
  LayoutDashboard,
  ListOrdered,
  LogOut,
  Menu,
  Moon,
  Pencil,
  Plus,
  Search,
  Settings,
  Shield,
  Sparkles,
  Sun,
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
  contributeToInvestment,
  createGoal,
  createHabit,
  createInvestment,
  deleteGoal,
  deleteHabit,
  deleteInvestment,
  deleteNotification,
  deleteTransaction,
  ensureDailyExpenseReminderNotification,
  ensureUserProfile,
  generateWeeklyDigest,
  markAllNotificationsRead,
  markNotificationRead,
  performDailyCheckin,
  seedStarterWorkspace,
  syncUnlockedBadges,
  updateHabitConfig,
  updateInvestment,
  updateTransaction,
  updateUserSettings,
  updateUserUiPreferences,
} from './firebase/ledgerService';
import { AppTourModal, type TourTargetTab } from './components/AppTourModal';
import { AuthScreen } from './components/AuthScreen';
import { BadgesAndRanksView } from './components/BadgesAndRanksView';
import { CashflowAndHabitChart, CategoryBreakdownList, ConsistencyHeatmap } from './components/Charts';
import { ErrorBoundary } from './components/ErrorBoundary';
import { InvestmentsView } from './components/InvestmentsView';
import {
  ContributeGoalModal,
  ContributeInvestmentModal,
  GoalModal,
  HabitModal,
  InvestmentModal,
  SettingsModal,
  TransactionModal,
} from './components/Modals';
import { NotificationDrawer } from './components/NotificationDrawer';
import { getTranslations } from './i18n/translations';
import {
  CATEGORIES,
  formatMoney,
  getIsoWeekKey,
  getLevelProgress,
  getTodayIsoDate,
  LANGUAGE_META,
  type AppNotification,
  type CountryCode,
  type Habit,
  type HabitCategory,
  type HabitLog,
  type InvestmentAccount,
  type LanguageCode,
  type SavingsGoal,
  type ThemeMode,
  type Transaction,
  type UnlockedBadge,
  type UserProfile,
} from './types/ledger';
import { escapeCsvCell } from './validation/schemas';

type NavView = TourTargetTab;

const THEME_STORAGE_KEY = 'ledgerloop_theme';
const LANG_STORAGE_KEY = 'ledgerloop_lang';
const COUNTRY_STORAGE_KEY = 'ledgerloop_country';

function readStoredTheme(): ThemeMode {
  try {
    const val = window.localStorage.getItem(THEME_STORAGE_KEY);
    return val === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

function readStoredLanguage(): LanguageCode {
  try {
    const val = window.localStorage.getItem(LANG_STORAGE_KEY) as LanguageCode | null;
    if (val && val in LANGUAGE_META) return val;
  } catch {
    // Ignore storage errors
  }
  return 'en';
}

function readStoredCountry(): CountryCode {
  try {
    const val = window.localStorage.getItem(COUNTRY_STORAGE_KEY) as CountryCode | null;
    if (val) return val;
  } catch {
    // Ignore storage errors
  }
  return 'US';
}

function habitCategoryLabel(category: HabitCategory | undefined, t: ReturnType<typeof getTranslations>): string {
  if (category === 'personal') return t.habitPersonal;
  if (category === 'fitness') return t.habitFitness;
  return t.habitFinancial;
}

function LedgerWorkspace() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [habitLogs, setHabitLogs] = useState<HabitLog[]>([]);
  const [goals, setGoals] = useState<SavingsGoal[]>([]);
  const [investments, setInvestments] = useState<InvestmentAccount[]>([]);
  const [badges, setBadges] = useState<UnlockedBadge[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  const [theme, setTheme] = useState<ThemeMode>(readStoredTheme);
  const [language, setLanguage] = useState<LanguageCode>(readStoredLanguage);
  const [country, setCountry] = useState<CountryCode>(readStoredCountry);

  const [activeView, setActiveView] = useState<NavView>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);

  const [txModalOpen, setTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [habitModalOpen, setHabitModalOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [contributingGoal, setContributingGoal] = useState<SavingsGoal | null>(null);

  const [investmentModalOpen, setInvestmentModalOpen] = useState(false);
  const [editingInvestment, setEditingInvestment] = useState<InvestmentAccount | null>(null);
  const [investmentPresetType, setInvestmentPresetType] = useState<string | undefined>(undefined);
  const [contributingInvestment, setContributingInvestment] = useState<InvestmentAccount | null>(null);

  const [txSearch, setTxSearch] = useState('');
  const [txTypeFilter, setTxTypeFilter] = useState<'all' | 'expense' | 'income'>('all');
  const [txCategoryFilter, setTxCategoryFilter] = useState<string>('All');
  const [habitCategoryFilter, setHabitCategoryFilter] = useState<'all' | HabitCategory>('all');

  const [browserNotifGranted, setBrowserNotifGranted] = useState<boolean>(() => {
    try {
      return typeof Notification !== 'undefined' && Notification.permission === 'granted';
    } catch {
      return false;
    }
  });

  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [toast, setToast] = useState<{ title: string; detail?: string } | null>(null);

  const t = useMemo(() => getTranslations(language), [language]);

  function showToast(title: string, detail?: string) {
    setToast({ title, detail });
    window.setTimeout(() => {
      setToast((curr) => (curr?.title === title ? null : curr));
    }, 4500);
  }

  // Sync Tailwind .dark class + localStorage
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage error
    }
  }, [theme]);

  useEffect(() => {
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, language);
    } catch {
      // Ignore storage error
    }
  }, [language]);

  useEffect(() => {
    try {
      window.localStorage.setItem(COUNTRY_STORAGE_KEY, country);
    } catch {
      // Ignore storage error
    }
  }, [country]);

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
        setInvestments([]);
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
          const data = snap.data() as UserProfile;
          setProfile(data);
          if (data.theme === 'dark' || data.theme === 'light') {
            setTheme(data.theme);
          }
          if (data.language && data.language in LANGUAGE_META) {
            setLanguage(data.language);
          }
          if (data.country) {
            setCountry(data.country);
          }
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

    const invPath = `users/${uid}/investments`;
    const unsubInvestments = onSnapshot(
      query(collection(db, 'users', uid, 'investments'), orderBy('createdAt', 'desc'), limit(40)),
      (snap) => {
        setInvestments(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<InvestmentAccount, 'id'>) })),
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, invPath),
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
      unsubInvestments();
      unsubBadges();
      unsubNotifs();
    };
  }, [authReady, uid]);

  // Derived metrics
  const today = getTodayIsoDate();
  const currentMonth = today.slice(0, 7);

  const monthStats = useMemo(() => {
    const thisMonth = transactions.filter((tx) => tx.occurredOn.startsWith(currentMonth));
    const spentCents = thisMonth.filter((tx) => tx.type === 'expense').reduce((s, tx) => s + tx.amountCents, 0);
    const incomeCents = thisMonth.filter((tx) => tx.type === 'income').reduce((s, tx) => s + tx.amountCents, 0);
    const essentialCents = thisMonth
      .filter((tx) => tx.type === 'expense' && tx.isEssential)
      .reduce((s, tx) => s + tx.amountCents, 0);
    return {
      spentCents,
      incomeCents,
      netCents: incomeCents - spentCents,
      essentialCents,
      count: thisMonth.length,
    };
  }, [transactions, currentMonth]);

  const todayExpenseCount = useMemo(
    () => transactions.filter((tx) => tx.type === 'expense' && tx.occurredOn === today).length,
    [transactions, today],
  );

  const totalInvestedValueCents = useMemo(
    () => investments.reduce((sum, inv) => sum + inv.balanceCents, 0),
    [investments],
  );

  const activeHabits = useMemo(() => habits.filter((h) => !h.archived), [habits]);
  const filteredHabits = useMemo(() => {
    if (habitCategoryFilter === 'all') return activeHabits;
    return activeHabits.filter((h) => (h.category || 'financial') === habitCategoryFilter);
  }, [activeHabits, habitCategoryFilter]);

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
    return transactions.filter((tx) => {
      if (txTypeFilter !== 'all' && tx.type !== txTypeFilter) return false;
      if (txCategoryFilter !== 'All' && tx.category !== txCategoryFilter) return false;
      if (q && !tx.merchant.toLowerCase().includes(q) && !tx.note.toLowerCase().includes(q) && !tx.category.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [transactions, txSearch, txTypeFilter, txCategoryFilter]);

  // Auto-open interactive tour once for users who haven't seen it yet
  useEffect(() => {
    if (!uid || !profile) return;
    if (profile.tourCompleted) return;
    try {
      const localDone = window.localStorage.getItem(`ledgerloop_tour_done_${uid}`);
      if (!localDone) {
        setTourOpen(true);
      }
    } catch {
      // Ignore storage error
    }
  }, [uid, profile]);

  // Ensure daily 3x expense check-in reminder notification in-app
  useEffect(() => {
    if (!uid || !profile) return;
    if (profile.dailyReminderEnabled === false) return;
    if (todayExpenseCount >= 3) return;
    void ensureDailyExpenseReminderNotification(uid, todayExpenseCount);
  }, [uid, profile, todayExpenseCount]);

  async function handleToggleTheme() {
    const next: ThemeMode = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    if (uid) {
      await updateUserUiPreferences(uid, { theme: next });
    }
  }

  async function handleLanguageChange(next: LanguageCode) {
    setLanguage(next);
    if (uid) {
      await updateUserUiPreferences(uid, { language: next });
    }
  }

  async function handleCountryChange(next: CountryCode) {
    setCountry(next);
    if (uid) {
      await updateUserUiPreferences(uid, { country: next });
    }
  }

  async function handleCompleteTour() {
    setTourOpen(false);
    if (!uid) return;
    try {
      window.localStorage.setItem(`ledgerloop_tour_done_${uid}`, '1');
    } catch {
      // Ignore storage errors
    }
    await updateUserUiPreferences(uid, { tourCompleted: true });
  }

  async function handleEnable3xReminders() {
    if (uid) {
      await updateUserUiPreferences(uid, { dailyReminderEnabled: true });
    }
    if (typeof Notification !== 'undefined') {
      try {
        const perm = await Notification.requestPermission();
        if (perm === 'granted') {
          setBrowserNotifGranted(true);
          new Notification('LedgerLoop 3x Daily Reminder Active', {
            body: 'We will remind you to open LedgerLoop morning, afternoon, and evening to log your expenses.',
          });
          showToast('3x Daily Reminders Enabled', 'Browser notifications & daily check-in alerts are active.');
          return;
        }
      } catch {
        // Fallback to in-app reminder confirmation
      }
    }
    showToast('In-App 3x Daily Reminders Active', 'Check your notification bell anytime for your daily 3-slot progress.');
  }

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
            ? `${formatMoney(res.savedCents, profile.currency)} swept toward your savings jar`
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

  async function handleContributeInvestment(account: InvestmentAccount, amountCents: number) {
    if (!uid || !profile) return;
    const res = await contributeToInvestment(uid, profile, account, amountCents);
    showToast(
      `Invested ${formatMoney(amountCents, profile.currency)}`,
      `+${res.xpEarned} XP added for ${account.accountName}`,
    );
  }

  async function handleSeedStarter() {
    if (!uid || !profile || profile.demoSeeded) return;
    setBusyAction('seed');
    try {
      await seedStarterWorkspace(uid, profile);
      showToast('Sample Data Loaded', '4 entries, 2 habits, 2 savings jars, and a weekly digest.');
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
      .map((tx) => {
        const amt = (tx.amountCents / 100).toFixed(2);
        return [
          escapeCsvCell(tx.occurredOn),
          escapeCsvCell(tx.type),
          escapeCsvCell(tx.merchant),
          escapeCsvCell(tx.category),
          escapeCsvCell(amt),
          escapeCsvCell(tx.isEssential ? 'Yes' : 'No'),
          escapeCsvCell(tx.note),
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
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center">
        <div className="text-sm font-medium text-slate-500 dark:text-slate-400">
          Loading LedgerLoop workspace...
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <AuthScreen
        language={language}
        theme={theme}
        onChangeLanguage={handleLanguageChange}
        onToggleTheme={handleToggleTheme}
      />
    );
  }

  if (!profile) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center">
        <div className="text-sm font-medium text-slate-500 dark:text-slate-400">
          Syncing your personal workspace...
        </div>
      </div>
    );
  }

  const levelInfo = getLevelProgress(profile.xp);
  const budgetPct =
    profile.monthlyBudgetCents > 0
      ? Math.round((monthStats.spentCents / profile.monthlyBudgetCents) * 100)
      : 0;
  const checkedInToday = profile.lastCheckinDate === today;

  const hour = new Date().getHours();
  const friendlyGreeting =
    hour < 12 ? t.greetingMorning : hour < 17 ? t.greetingAfternoon : t.greetingEvening;
  const firstName = profile.displayName.split(' ')[0] || profile.displayName;

  const navItems: Array<{ id: NavView; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'overview', label: t.navOverview, icon: LayoutDashboard },
    { id: 'transactions', label: t.navTransactions, icon: ListOrdered },
    { id: 'habits', label: t.navHabits, icon: Flame },
    { id: 'investments', label: t.navInvestments, icon: Landmark },
    { id: 'goals', label: t.navGoals, icon: Target },
    { id: 'badges', label: t.navBadges, icon: Trophy },
  ];

  const viewTitle = navItems.find((i) => i.id === activeView)?.label || t.navOverview;

  const dailySlots = [
    { label: t.morningSlot, filled: todayExpenseCount >= 1 },
    { label: t.afternoonSlot, filled: todayExpenseCount >= 2 },
    { label: t.eveningSlot, filled: todayExpenseCount >= 3 },
  ];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex transition-colors">
      {/* Desktop Sidebar (260px) */}
      <aside className="hidden lg:flex lg:w-[260px] lg:flex-col bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 shrink-0">
        <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <span className="text-lg font-display font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {t.appName}
          </span>
          <button
            type="button"
            onClick={handleToggleTheme}
            aria-label={theme === 'dark' ? t.lightMode : t.darkMode}
            className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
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
                    ? 'bg-slate-900 dark:bg-emerald-700 text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}

          <div className="pt-3 mt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
            <button
              type="button"
              onClick={() => setTourOpen(true)}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg text-emerald-700 dark:text-emerald-400 bg-emerald-50/70 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-950/70 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Compass className="w-4 h-4 shrink-0" />
              <span>{t.tourBtn}</span>
            </button>

            <div className="flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
              <Globe2 className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
              <select
                aria-label={t.languageLabel}
                value={language}
                onChange={(e) => handleLanguageChange(e.target.value as LanguageCode)}
                className="w-full text-xs font-medium bg-transparent text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer"
              >
                {(Object.keys(LANGUAGE_META) as LanguageCode[]).map((code) => (
                  <option key={code} value={code} className="bg-white dark:bg-slate-900">
                    {LANGUAGE_META[code].label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </nav>

        {/* Compact Level & Account Footer */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                Lv.{levelInfo.level} {levelInfo.rankTitle}
              </span>
              <span className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                {profile.xp} XP
              </span>
            </div>
            <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-600 rounded-full transition-all duration-300"
                style={{ width: `${Math.max(4, levelInfo.pct)}%` }}
              />
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              {profile.streakFreezes} streak shield{profile.streakFreezes === 1 ? '' : 's'} ready
            </p>
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                {profile.displayName}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{profile.email}</p>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                aria-label={t.preferences}
                className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Settings className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => signOut(auth)}
                aria-label={t.signOut}
                className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-red-600 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex bg-slate-900/45 dark:bg-slate-950/75">
          <div className="w-72 bg-white dark:bg-slate-900 h-full border-r border-slate-200 dark:border-slate-800 flex flex-col p-4">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
              <span className="text-lg font-display font-bold text-slate-900 dark:text-slate-100">
                {t.appName}
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 py-4 space-y-1 overflow-y-auto">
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
                      active
                        ? 'bg-slate-900 dark:bg-emerald-700 text-white'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setTourOpen(true);
                }}
                className="w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg text-emerald-700 dark:text-emerald-400 bg-emerald-50/70 dark:bg-emerald-950/40"
              >
                <Compass className="w-4 h-4" />
                <span>{t.tourBtn}</span>
              </button>
            </nav>

            <div className="py-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <select
                  aria-label={t.languageLabel}
                  value={language}
                  onChange={(e) => handleLanguageChange(e.target.value as LanguageCode)}
                  className="flex-1 px-2.5 py-1.5 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100"
                >
                  {(Object.keys(LANGUAGE_META) as LanguageCode[]).map((code) => (
                    <option key={code} value={code}>
                      {LANGUAGE_META[code].label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleToggleTheme}
                  className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                >
                  {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                </button>
              </div>
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setSettingsOpen(true);
                  }}
                  className="text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  {t.preferences}
                </button>
                <button
                  type="button"
                  onClick={() => signOut(auth)}
                  className="text-xs font-medium text-red-600"
                >
                  {t.signOut}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar: Single row, 3 zones */}
        <header className="sticky top-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs border-b border-slate-200 dark:border-slate-800 px-4 sm:px-8 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-2 -ml-2 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 rounded-lg"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm truncate">
              <span className="text-slate-500 dark:text-slate-400 hidden sm:inline truncate">
                {friendlyGreeting}, {firstName}
              </span>
              <span className="text-slate-300 dark:text-slate-700 hidden sm:inline">/</span>
              <h1 className="font-display font-semibold text-slate-900 dark:text-slate-100 truncate">
                {viewTitle}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="hidden md:flex items-center gap-3 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
              <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-400 font-semibold">
                <Flame className="w-4 h-4" />
                {profile.currentStreak}d
              </span>
              <span className="text-slate-300 dark:text-slate-700">|</span>
              <span>{profile.xp.toLocaleString()} XP</span>
            </div>

            <button
              type="button"
              onClick={() => setTourOpen(true)}
              title={t.watchVideoTour}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-950/70 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <Compass className="w-3.5 h-3.5" />
              <span>{t.tourBtn}</span>
            </button>

            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label={theme === 'dark' ? t.lightMode : t.darkMode}
              className="lg:hidden p-2 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => setNotifOpen(true)}
              aria-label="Open notifications and weekly digests"
              className="relative p-2 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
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
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 dark:bg-emerald-700 hover:bg-slate-800 dark:hover:bg-emerald-600 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{t.addExpenseBtn}</span>
            </button>
          </div>
        </header>

        {/* Live Action Toast */}
        {toast && (
          <div className="fixed bottom-5 right-5 z-50 max-w-sm bg-slate-900 dark:bg-slate-800 text-white rounded-xl px-4 py-3 border border-slate-800 dark:border-slate-700 shadow-lg flex items-start gap-3">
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
              {/* Optional One-Time Starter Workspace Banner + Guided Tour Quick Link */}
              {!profile.demoSeeded && transactions.length === 0 && habits.length === 0 && (
                <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h2 className="text-sm font-display font-semibold text-slate-900 dark:text-slate-100">
                      Welcome to LedgerLoop, {firstName}
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                      Watch our 45-second video &amp; audio tour, or load sample data to explore streaks, multi-habits, and investments right away.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setTourOpen(true)}
                      className="px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
                    >
                      {t.watchVideoTour}
                    </button>
                    <button
                      type="button"
                      onClick={handleSeedStarter}
                      disabled={busyAction === 'seed'}
                      className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
                    >
                      {busyAction === 'seed' ? 'Populating...' : t.loadStarter}
                    </button>
                  </div>
                </section>
              )}

              {/* Daily 3x Expense Check-In Tracker + Reminder Card */}
              <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-start sm:items-center gap-3.5">
                    <div className="w-11 h-11 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center shrink-0">
                      <BellRing className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-sm font-display font-semibold text-slate-900 dark:text-slate-100">
                          {t.dailyRhythmTitle}
                        </h2>
                        <span className="text-xs font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                          {Math.min(3, todayExpenseCount)}/3 today
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                        {todayExpenseCount >= 3 ? t.dailyRhythmGoalMet : t.dailyRhythmSubtitle}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={handleEnable3xReminders}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                        browserNotifGranted
                          ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                          : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-emerald-500'
                      }`}
                    >
                      <Bell className="w-3.5 h-3.5" />
                      {browserNotifGranted ? t.remindersActive : t.enableReminders}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setEditingTx(null);
                        setTxModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      {t.addExpenseBtn}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {dailySlots.map((slot, idx) => (
                    <button
                      key={slot.label}
                      type="button"
                      onClick={() => {
                        if (!slot.filled) {
                          setEditingTx(null);
                          setTxModalOpen(true);
                        }
                      }}
                      className={`flex items-center justify-between px-4 py-3 rounded-lg border text-left transition-colors ${
                        slot.filled
                          ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50/60 dark:bg-emerald-950/30 cursor-default'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 hover:border-emerald-500 cursor-pointer'
                      }`}
                    >
                      <div>
                        <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 block">
                          Check-In #{idx + 1}
                        </span>
                        <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {slot.label}
                        </span>
                      </div>
                      <span
                        className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-semibold ${
                          slot.filled
                            ? 'bg-emerald-600 text-white'
                            : 'border border-slate-300 dark:border-slate-600 text-slate-400'
                        }`}
                      >
                        {slot.filled ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                      </span>
                    </button>
                  ))}
                </div>
              </section>

              {/* Daily Habit & Check-In Momentum Strip */}
              <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-start sm:items-center gap-4">
                  <div className="w-11 h-11 rounded-lg bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 flex items-center justify-center shrink-0">
                    <Flame className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {profile.currentStreak}-Day Streak
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Best: {profile.longestStreak}d</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1">
                        <Shield className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                        {profile.streakFreezes} shield{profile.streakFreezes === 1 ? '' : 's'}
                      </span>
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
                      {checkedInToday
                        ? `Checked in today · ${completedTodayCount} of ${activeHabits.length} daily habits completed.`
                        : 'Claim your daily check-in (+15 XP + streak multiplier) or log an expense to grow your streak.'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  {checkedInToday ? (
                    <span className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 rounded-lg whitespace-nowrap">
                      <CalendarCheck2 className="w-4 h-4" />
                      {t.checkedInToday}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={handleDailyCheckin}
                      disabled={busyAction === 'checkin'}
                      className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
                    >
                      <CalendarCheck2 className="w-4 h-4" />
                      {busyAction === 'checkin' ? 'Claiming...' : t.claimCheckin}
                    </button>
                  )}
                </div>
              </section>

              {/* 4-Column KPI Strip */}
              <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {t.kpiMonthlySpend}
                  </p>
                  <p className="text-2xl font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 mt-2">
                    {formatMoney(monthStats.spentCents, profile.currency)}
                  </p>
                  <p
                    className={`text-xs font-mono tabular-nums mt-2 ${
                      budgetPct > 100
                        ? 'text-red-600 dark:text-red-400'
                        : budgetPct > 85
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-emerald-700 dark:text-emerald-400'
                    }`}
                  >
                    {budgetPct}% of {formatMoney(profile.monthlyBudgetCents, profile.currency, true)} budget
                  </p>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {t.kpiNetCashflow}
                  </p>
                  <p
                    className={`text-2xl font-mono tabular-nums font-semibold mt-2 ${
                      monthStats.netCents >= 0
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-red-600 dark:text-red-400'
                    }`}
                  >
                    {monthStats.netCents >= 0 ? '+' : ''}
                    {formatMoney(monthStats.netCents, profile.currency)}
                  </p>
                  <p className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 mt-2">
                    Income {formatMoney(monthStats.incomeCents, profile.currency, true)}
                  </p>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {t.kpiHabitSavings}
                  </p>
                  <p className="text-2xl font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 mt-2">
                    {formatMoney(profile.totalHabitSavedCents, profile.currency)}
                  </p>
                  <p className="text-xs font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-2">
                    {profile.totalHabitsCompleted} habits completed
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveView('investments')}
                  className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-emerald-500 rounded-xl p-5 transition-colors cursor-pointer"
                >
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {t.kpiInvestments}
                  </p>
                  <p className="text-2xl font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 mt-2">
                    {formatMoney(totalInvestedValueCents, profile.currency)}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
                    {investments.length} {investments.length === 1 ? 'account' : 'accounts'} · Lv.{levelInfo.level} {levelInfo.rankTitle}
                  </p>
                </button>
              </section>

              {/* Main 2-Column Workspace Grid */}
              <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Left 7 cols: Cashflow Chart + Today's Habit Checklist */}
                <div className="lg:col-span-7 space-y-6">
                  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
                    <div className="flex items-center justify-between gap-4 mb-5">
                      <div>
                        <h2 className="text-base font-display font-semibold text-slate-900 dark:text-slate-100">
                          14-Day Spend Pace &amp; Habit Momentum
                        </h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          Hover any day to inspect daily spending vs. budget pace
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

                  {/* Today's Habits Quick Checkoff (Money, Personal & Fitness) */}
                  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
                    <div className="flex items-center justify-between gap-4 mb-4">
                      <div>
                        <h2 className="text-base font-display font-semibold text-slate-900 dark:text-slate-100">
                          Today’s Daily Habits
                        </h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          Money, Personal &amp; Fitness routines — earn XP and sweep savings
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingHabit(null);
                          setHabitModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        {t.addHabitBtn}
                      </button>
                    </div>

                    {activeHabits.length === 0 ? (
                      <div className="py-8 text-center border border-dashed border-slate-200 dark:border-slate-700 rounded-lg">
                        <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                          No active habits yet
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-3">
                          Create a Money, Personal, or Fitness habit to build daily momentum.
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
                      <div className="divide-y divide-slate-100 dark:divide-slate-800">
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
                                      : 'border-slate-300 dark:border-slate-600 hover:border-emerald-600 bg-white dark:bg-slate-800'
                                  }`}
                                >
                                  {doneToday && <Check className="w-3.5 h-3.5" />}
                                </button>
                                <div className="min-w-0">
                                  <p
                                    className={`text-sm font-medium ${
                                      doneToday
                                        ? 'line-through text-slate-400 dark:text-slate-500'
                                        : 'text-slate-900 dark:text-slate-100'
                                    }`}
                                  >
                                    {habit.title}
                                  </p>
                                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                                    {habitCategoryLabel(habit.category, t)} · {habit.currentStreak}d streak · +{habit.xpReward} XP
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
                                    ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 cursor-default'
                                    : 'text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer'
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

                {/* Right 5 cols: Active Savings Jars, Weekly Digest Preview, Category Pace */}
                <div className="lg:col-span-5 space-y-6">
                  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
                    <div className="flex items-center justify-between gap-4 mb-4">
                      <div>
                        <h2 className="text-base font-display font-semibold text-slate-900 dark:text-slate-100">
                          {t.navGoals}
                        </h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          Reach 100% to unlock rewards &amp; bonus XP
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setGoalModalOpen(true)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        {t.newGoalBtn}
                      </button>
                    </div>

                    {goals.length === 0 ? (
                      <div className="py-6 text-center border border-dashed border-slate-200 dark:border-slate-700 rounded-lg">
                        <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                          No savings jars yet
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-3">
                          Set a savings target paired with a fun personal reward.
                        </p>
                        <button
                          type="button"
                          onClick={() => setGoalModalOpen(true)}
                          className="px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 dark:bg-emerald-700 rounded-lg cursor-pointer"
                        >
                          Create First Savings Jar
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
                            <div
                              key={goal.id}
                              className="space-y-2 pb-4 border-b border-slate-100 dark:border-slate-800 last:border-b-0 last:pb-0"
                            >
                              <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                                    {goal.title}
                                  </p>
                                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                                    Reward: {goal.rewardTitle} · +{goal.xpBonus} XP
                                  </p>
                                </div>
                                {!isCompleted ? (
                                  <button
                                    type="button"
                                    onClick={() => setContributingGoal(goal)}
                                    className="px-2.5 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/50 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 rounded-md shrink-0 whitespace-nowrap cursor-pointer"
                                  >
                                    + Deposit
                                  </button>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 shrink-0">
                                    <Trophy className="w-3.5 h-3.5" />
                                    Claimed
                                  </span>
                                )}
                              </div>

                              <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all duration-300 ${
                                    isCompleted ? 'bg-emerald-600' : 'bg-slate-900 dark:bg-emerald-500'
                                  }`}
                                  style={{ width: `${Math.max(3, pct)}%` }}
                                />
                              </div>

                              <div className="flex items-center justify-between text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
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
                  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <h2 className="text-base font-display font-semibold text-slate-900 dark:text-slate-100">
                        Weekly Summary Digest
                      </h2>
                      <button
                        type="button"
                        onClick={() => handleGenerateDigest()}
                        disabled={busyAction === 'digest'}
                        className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 cursor-pointer whitespace-nowrap"
                      >
                        {busyAction === 'digest' ? 'Refreshing...' : 'Refresh Digest'}
                      </button>
                    </div>

                    {latestWeeklySummary ? (
                      <div className="space-y-3">
                        <p className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                          {latestWeeklySummary.title}
                        </p>
                        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                          {latestWeeklySummary.body}
                        </p>
                        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-3 gap-2 text-xs">
                          <div>
                            <span className="text-slate-500 dark:text-slate-400 block">7d Spend</span>
                            <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                              {formatMoney(latestWeeklySummary.spentCents, profile.currency, true)}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-500 dark:text-slate-400 block">Saved</span>
                            <span className="font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                              {formatMoney(latestWeeklySummary.savedCents, profile.currency, true)}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-500 dark:text-slate-400 block">Habits</span>
                            <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                              {latestWeeklySummary.habitsCount}
                            </span>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="py-3 space-y-2">
                        <p className="text-xs text-slate-600 dark:text-slate-400">
                          Generate a friendly 7-day breakdown of your spending pace, habit streaks, and savings.
                        </p>
                        <button
                          type="button"
                          onClick={() => handleGenerateDigest()}
                          disabled={busyAction === 'digest'}
                          className="px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 dark:bg-emerald-700 rounded-lg hover:bg-slate-800 dark:hover:bg-emerald-600 cursor-pointer"
                        >
                          Generate First Digest
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Category Spending Pacing */}
                  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
                    <h2 className="text-base font-display font-semibold text-slate-900 dark:text-slate-100">
                      This Month by Category
                    </h2>
                    <CategoryBreakdownList transactions={transactions} currency={profile.currency} />
                  </div>
                </div>
              </section>

              {/* Recent Spending Entries */}
              <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
                  <h2 className="text-base font-display font-semibold text-slate-900 dark:text-slate-100">
                    Recent Spending &amp; Income
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveView('transactions')}
                    className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 cursor-pointer"
                  >
                    View all entries
                  </button>
                </div>
                {transactions.length === 0 ? (
                  <div className="p-8 text-center">
                    <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                      No expenses logged yet
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-4">
                      Add your first expense or income entry to earn +15 XP and start your 3x daily rhythm.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingTx(null);
                        setTxModalOpen(true);
                      }}
                      className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 dark:bg-emerald-700 rounded-lg cursor-pointer"
                    >
                      Add First Entry
                    </button>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          <th className="py-2.5 px-6">Place / Source</th>
                          <th className="py-2.5 px-4">Category</th>
                          <th className="py-2.5 px-4">Date</th>
                          <th className="py-2.5 px-6 text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                        {transactions.slice(0, 6).map((tx) => (
                          <tr
                            key={tx.id}
                            className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors"
                          >
                            <td className="py-2.5 px-6">
                              <span className="font-medium text-slate-900 dark:text-slate-100 block">
                                {tx.merchant}
                              </span>
                              {tx.note && (
                                <span className="text-xs text-slate-500 dark:text-slate-400">
                                  {tx.note}
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-4 text-xs text-slate-600 dark:text-slate-400">
                              {tx.category} · {tx.isEssential ? 'Essential' : 'Extra'}
                            </td>
                            <td className="py-2.5 px-4 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                              {tx.occurredOn}
                            </td>
                            <td
                              className={`py-2.5 px-6 text-right font-mono tabular-nums font-semibold ${
                                tx.type === 'income'
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-slate-900 dark:text-slate-100'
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

          {/* SPENDING / TRANSACTIONS VIEW */}
          {activeView === 'transactions' && (
            <div className="space-y-6">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-3 flex-1">
                  <div className="relative flex-1 min-w-[200px] max-w-xs">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={txSearch}
                      onChange={(e) => setTxSearch(e.target.value)}
                      placeholder="Search place or note..."
                      className="w-full pl-9 pr-3 py-2 text-xs bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-emerald-600"
                    />
                  </div>

                  <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                    {(['all', 'expense', 'income'] as const).map((filterVal) => (
                      <button
                        key={filterVal}
                        type="button"
                        onClick={() => setTxTypeFilter(filterVal)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize cursor-pointer ${
                          txTypeFilter === filterVal
                            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {filterVal}
                      </button>
                    ))}
                  </div>

                  <select
                    value={txCategoryFilter}
                    onChange={(e) => setTxCategoryFilter(e.target.value)}
                    className="px-3 py-2 text-xs border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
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
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50"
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
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 dark:bg-emerald-700 hover:bg-slate-800 dark:hover:bg-emerald-600 rounded-lg cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {t.addExpenseBtn}
                  </button>
                </div>
              </div>

              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                {filteredTransactions.length === 0 ? (
                  <div className="p-10 text-center space-y-2">
                    <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                      No matching entries
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Try clearing your search filters or add a new expense/income entry.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          <th className="py-3 px-6">Place / Source</th>
                          <th className="py-3 px-4">Category</th>
                          <th className="py-3 px-4">Date</th>
                          <th className="py-3 px-4 text-right">Amount</th>
                          <th className="py-3 px-6 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                        {filteredTransactions.map((tx) => (
                          <tr
                            key={tx.id}
                            className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors"
                          >
                            <td className="py-2.5 px-6">
                              <span className="font-medium text-slate-900 dark:text-slate-100 block">
                                {tx.merchant}
                              </span>
                              {tx.note && (
                                <span className="text-xs text-slate-500 dark:text-slate-400">
                                  {tx.note}
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-4 text-xs text-slate-600 dark:text-slate-400">
                              {tx.category} · {tx.type === 'income' ? 'Income' : tx.isEssential ? 'Essential' : 'Extra'}
                            </td>
                            <td className="py-2.5 px-4 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                              {tx.occurredOn}
                            </td>
                            <td
                              className={`py-2.5 px-4 text-right font-mono tabular-nums font-semibold ${
                                tx.type === 'income'
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-slate-900 dark:text-slate-100'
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
                                  className="p-1.5 text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  aria-label={`Delete ${tx.merchant}`}
                                  onClick={() => deleteTransaction(uid!, tx.id)}
                                  className="p-1.5 text-slate-400 hover:text-red-600 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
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

          {/* HABITS (FINANCIAL, PERSONAL & FITNESS) */}
          {activeView === 'habits' && (
            <div className="space-y-6">
              <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
                  <div>
                    <h2 className="text-base font-display font-semibold text-slate-900 dark:text-slate-100">
                      Streaks &amp; Daily Rhythm
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      Build lasting Money, Personal, and Fitness routines in one place.
                    </p>
                  </div>

                  <div className="grid grid-cols-3 gap-4 py-4 border-y border-slate-100 dark:border-slate-800">
                    <div>
                      <span className="text-xs text-slate-500 dark:text-slate-400 block">Current</span>
                      <span className="text-xl font-mono tabular-nums font-semibold text-amber-600 dark:text-amber-400">
                        {profile.currentStreak}d
                      </span>
                    </div>
                    <div>
                      <span className="text-xs text-slate-500 dark:text-slate-400 block">Best</span>
                      <span className="text-xl font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                        {profile.longestStreak}d
                      </span>
                    </div>
                    <div>
                      <span className="text-xs text-slate-500 dark:text-slate-400 block">Shields</span>
                      <span className="text-xl font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                        {profile.streakFreezes}
                      </span>
                    </div>
                  </div>

                  <ConsistencyHeatmap habitLogs={habitLogs} transactions={transactions} />
                </div>

                <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <h2 className="text-base font-display font-semibold text-slate-900 dark:text-slate-100">
                        Your Habits
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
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
                      {t.addHabitBtn}
                    </button>
                  </div>

                  {/* Category Filter Tabs: All | Money | Personal | Fitness */}
                  <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                    {(
                      [
                        { id: 'all', label: t.habitAll },
                        { id: 'financial', label: t.habitFinancial },
                        { id: 'personal', label: t.habitPersonal },
                        { id: 'fitness', label: t.habitFitness },
                      ] as const
                    ).map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setHabitCategoryFilter(cat.id)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                          habitCategoryFilter === cat.id
                            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>

                  {filteredHabits.length === 0 ? (
                    <div className="py-10 text-center border border-dashed border-slate-200 dark:border-slate-700 rounded-lg">
                      <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                        No habits in this category yet
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        Create a Money, Personal, or Fitness habit to start earning XP and streaks.
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                      {filteredHabits.map((habit) => {
                        const doneToday = habit.lastCompletedOn === today;
                        const linkedGoal = goals.find((g) => g.id === habit.linkedGoalId);
                        const catLabel = habitCategoryLabel(habit.category, t);
                        return (
                          <div key={habit.id} className="py-4 flex items-start justify-between gap-4">
                            <div className="space-y-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                                  {habit.title}
                                </h3>
                                <span className="text-xs font-mono tabular-nums text-amber-700 dark:text-amber-400">
                                  {catLabel} · {habit.currentStreak}d streak
                                </span>
                              </div>
                              {habit.description && (
                                <p className="text-xs text-slate-600 dark:text-slate-400">
                                  {habit.description}
                                </p>
                              )}
                              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                                {habit.frequency} · +{habit.xpReward} XP ·{' '}
                                {habit.estimatedSaveCents > 0
                                  ? `Saves ${formatMoney(habit.estimatedSaveCents, profile.currency, true)}`
                                  : 'Consistency habit'}
                                {linkedGoal ? ` → ${linkedGoal.title}` : ''}
                              </p>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                disabled={doneToday || busyAction === `habit_${habit.id}`}
                                onClick={() => handleCompleteHabit(habit)}
                                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                                  doneToday
                                    ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 cursor-default'
                                    : 'bg-slate-900 dark:bg-emerald-700 text-white hover:bg-slate-800 dark:hover:bg-emerald-600'
                                }`}
                              >
                                {doneToday ? 'Done' : 'Complete Today'}
                              </button>
                              <button
                                type="button"
                                aria-label={`Edit ${habit.title}`}
                                onClick={() => {
                                  setEditingHabit(habit);
                                  setHabitModalOpen(true);
                                }}
                                className="p-1.5 text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label={`Delete ${habit.title}`}
                                onClick={() => deleteHabit(uid!, habit.id)}
                                className="p-1.5 text-slate-400 hover:text-red-600 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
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

          {/* INVESTMENTS VIEW */}
          {activeView === 'investments' && (
            <InvestmentsView
              investments={investments}
              currency={profile.currency}
              country={country}
              t={t}
              onChangeCountry={handleCountryChange}
              onAddAccount={(preset) => {
                setEditingInvestment(null);
                setInvestmentPresetType(preset);
                setInvestmentModalOpen(true);
              }}
              onEditAccount={(acc) => {
                setEditingInvestment(acc);
                setInvestmentPresetType(undefined);
                setInvestmentModalOpen(true);
              }}
              onContributeAccount={setContributingInvestment}
              onDeleteAccount={(id) => deleteInvestment(uid!, id)}
            />
          )}

          {/* SAVINGS JARS / GOALS VIEW */}
          {activeView === 'goals' && (
            <div className="space-y-6">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-display font-semibold text-slate-900 dark:text-slate-100">
                    {t.navGoals} &amp; Rewards
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Reach any target to unlock its reward, bonus XP, and +1 Streak Shield.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setGoalModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 dark:bg-emerald-700 hover:bg-slate-800 dark:hover:bg-emerald-600 rounded-lg cursor-pointer shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  {t.newGoalBtn}
                </button>
              </div>

              {goals.length === 0 ? (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-2">
                  <Target className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                    No savings jars created yet
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Create a target jar and connect daily habits to fill it automatically.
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
                        className={`bg-white dark:bg-slate-900 border rounded-xl p-6 space-y-4 ${
                          isCompleted
                            ? 'border-emerald-300 dark:border-emerald-700'
                            : 'border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div className="min-w-0">
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {isCompleted ? 'Completed' : 'Active Jar'} · +{goal.xpBonus} XP Bonus
                              {goal.deadline ? ` · Target ${goal.deadline}` : ''}
                            </p>
                            <h3 className="text-lg font-display font-semibold text-slate-900 dark:text-slate-100 mt-1 truncate">
                              {goal.title}
                            </h3>
                          </div>
                          <button
                            type="button"
                            aria-label={`Delete ${goal.title}`}
                            onClick={() => deleteGoal(uid!, goal.id)}
                            className="p-1.5 text-slate-400 hover:text-red-600 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="space-y-2">
                          <div className="flex items-baseline justify-between text-sm font-mono tabular-nums">
                            <span className="font-semibold text-slate-900 dark:text-slate-100">
                              {formatMoney(goal.currentCents, profile.currency)}
                            </span>
                            <span className="text-xs text-slate-500 dark:text-slate-400">
                              of {formatMoney(goal.targetCents, profile.currency)} ({pct}%)
                            </span>
                          </div>
                          <div className="h-2.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${
                                isCompleted ? 'bg-emerald-600' : 'bg-slate-900 dark:bg-emerald-500'
                              }`}
                              style={{ width: `${Math.max(3, pct)}%` }}
                            />
                          </div>
                        </div>

                        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4">
                          <div className="min-w-0">
                            <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                              {isCompleted ? 'Reward Unlocked' : 'Reward Treat'}
                            </span>
                            <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate block">
                              {goal.rewardTitle}
                            </span>
                            {linkedHabits.length > 0 && (
                              <span className="text-[11px] text-emerald-700 dark:text-emerald-400 block mt-0.5">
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
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 shrink-0">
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

          {/* BADGES & LEVELS VIEW */}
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

      <AppTourModal
        open={tourOpen}
        language={language}
        isDark={theme === 'dark'}
        t={t}
        onClose={() => setTourOpen(false)}
        onComplete={handleCompleteTour}
        onNavigateTab={(tab) => setActiveView(tab)}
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
            showToast('Entry Updated');
          } else {
            const res = await addTransaction(uid, profile, payload);
            showToast('Entry Saved', `+${res.xpEarned} XP · Streak active`);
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
            showToast('Habit Created', 'Check it off daily to build streaks and earn XP.');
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
          showToast('Savings Jar Created', `Reach 100% to unlock "${payload.rewardTitle}"`);
        }}
      />

      <ContributeGoalModal
        key={contributingGoal?.id || 'closed-contrib'}
        goal={contributingGoal}
        currency={profile.currency}
        onClose={() => setContributingGoal(null)}
        onContribute={handleContributeGoal}
      />

      <InvestmentModal
        key={
          editingInvestment?.id ||
          (investmentModalOpen ? `new-inv-${investmentPresetType || 'default'}` : 'closed-inv')
        }
        open={investmentModalOpen}
        editing={editingInvestment}
        defaultCountry={country}
        presetAccountType={investmentPresetType}
        currency={profile.currency}
        onClose={() => {
          setInvestmentModalOpen(false);
          setEditingInvestment(null);
          setInvestmentPresetType(undefined);
        }}
        onSave={async (payload) => {
          if (!uid) return;
          if (editingInvestment) {
            await updateInvestment(uid, editingInvestment.id, payload);
            showToast('Investment Account Updated');
          } else {
            await createInvestment(uid, payload);
            showToast('Investment Account Created', `${payload.accountName} added to your portfolio.`);
          }
        }}
      />

      <ContributeInvestmentModal
        key={contributingInvestment?.id || 'closed-inv-contrib'}
        account={contributingInvestment}
        currency={profile.currency}
        onClose={() => setContributingInvestment(null)}
        onContribute={handleContributeInvestment}
      />

      <SettingsModal
        key={settingsOpen ? 'open-settings' : 'closed-settings'}
        open={settingsOpen}
        profile={profile}
        currentLanguage={language}
        currentTheme={theme}
        currentCountry={country}
        onClose={() => setSettingsOpen(false)}
        onSave={async (payload) => {
          if (!uid) return;
          setLanguage(payload.language);
          setTheme(payload.theme);
          setCountry(payload.country);
          await updateUserSettings(uid, payload);
          showToast('Settings Saved');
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
