import { useEffect, useMemo, useRef, useState } from 'react';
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
  CheckCircle2,
  Compass,
  Download,
  Flame,
  Globe2,
  Landmark,
  LayoutDashboard,
  ListOrdered,
  Lock,
  LogOut,
  Menu,
  Moon,
  Pencil,
  Plus,
  Search,
  Settings,
  Smartphone,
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
import { BrandMark } from './components/BrandMark';
import { CashflowAndHabitChart, CategoryBreakdownList, ConsistencyHeatmap } from './components/Charts';
import { EmailVerificationGate } from './components/EmailVerificationGate';
import { ErrorBoundary } from './components/ErrorBoundary';
import { InvestmentsView } from './components/InvestmentsView';
import { MobileAppModal } from './components/MobileAppModal';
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
import { OfflineIndicator } from './components/OfflineIndicator';
import { PinLockScreen } from './components/PinLockScreen';
import { usePWAInstall } from './hooks/usePWAInstall';
import { getTranslations } from './i18n/translations';
import {
  clearSessionActivity,
  clearUserPin,
  getSessionTimeoutMinutes,
  hasPinConfigured,
  isSessionExpired,
  setSessionTimeoutMinutes,
  setUserPin,
  touchSessionActivity,
} from './security/pinAndSession';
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
import { escapeCsvCell, type SessionTimeoutMinutes } from './validation/schemas';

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

  const [pinUnlocked, setPinUnlocked] = useState(false);
  const [hasPin, setHasPin] = useState(false);
  const [sessionTimeoutMinutes, setSessionTimeoutState] = useState<SessionTimeoutMinutes>(15);
  const [sessionIdleWarningSec, setSessionIdleWarningSec] = useState<number | null>(null);
  const [sessionExpiredNotice, setSessionExpiredNotice] = useState(false);
  const [mobileAppModalOpen, setMobileAppModalOpen] = useState(false);
  const [, setVerificationTick] = useState(0);

  const justAuthenticatedRef = useRef(false);
  const lastActivityRef = useRef<number>(Date.now());
  const quickActionHandledRef = useRef(false);

  const { canPromptInstall, isInstalled, isIos, promptInstall } = usePWAInstall();

  const t = useMemo(() => getTranslations(language), [language]);

  function showToast(title: string, detail?: string) {
    setToast({ title, detail });
    window.setTimeout(() => {
      setToast((curr) => (curr?.title === title ? null : curr));
    }, 4500);
  }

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

  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      if (nextUser) {
        const timeoutMins = getSessionTimeoutMinutes(nextUser.uid);
        if (!justAuthenticatedRef.current && isSessionExpired(nextUser.uid, timeoutMins)) {
          clearSessionActivity(nextUser.uid);
          setSessionExpiredNotice(true);
          setPinUnlocked(false);
          setUser(null);
          setAuthReady(true);
          await signOut(auth);
          return;
        }

        setUser(nextUser);
        setSessionTimeoutState(timeoutMins);
        const pinExists = hasPinConfigured(nextUser.uid);
        setHasPin(pinExists);

        if (justAuthenticatedRef.current || !pinExists) {
          setPinUnlocked(true);
          justAuthenticatedRef.current = false;
        } else {
          setPinUnlocked(false);
        }

        lastActivityRef.current = Date.now();
        touchSessionActivity(nextUser.uid, lastActivityRef.current);

        if (nextUser.emailVerified) {
          await ensureUserProfile(nextUser);
        }
      } else {
        setUser(null);
        setProfile(null);
        setTransactions([]);
        setHabits([]);
        setHabitLogs([]);
        setGoals([]);
        setInvestments([]);
        setBadges([]);
        setNotifications([]);
        setPinUnlocked(false);
        setHasPin(false);
        setSessionIdleWarningSec(null);
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const uid = user?.uid || null;

  useEffect(() => {
    if (!authReady || !uid || !user?.emailVerified || !pinUnlocked) return;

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
  }, [authReady, uid, user?.emailVerified, pinUnlocked]);

  // Automatic inactivity session timeout & pre-logout countdown
  useEffect(() => {
    if (!uid || !user?.emailVerified || !pinUnlocked) return;

    const timeoutMs = sessionTimeoutMinutes * 60_000;
    lastActivityRef.current = Date.now();
    touchSessionActivity(uid, lastActivityRef.current);

    let lastTouchWrite = Date.now();

    function recordActivity() {
      const now = Date.now();
      lastActivityRef.current = now;
      setSessionIdleWarningSec(null);
      if (now - lastTouchWrite > 5_000) {
        lastTouchWrite = now;
        touchSessionActivity(uid!, now);
      }
    }

    function handleVisibility() {
      if (document.visibilityState === 'visible') {
        const elapsed = Date.now() - lastActivityRef.current;
        if (elapsed >= timeoutMs) {
          clearSessionActivity(uid!);
          setSessionExpiredNotice(true);
          setSessionIdleWarningSec(null);
          setPinUnlocked(false);
          void signOut(auth);
        }
      }
    }

    const events: Array<keyof WindowEventMap> = [
      'pointerdown',
      'keydown',
      'scroll',
      'touchstart',
    ];
    for (const ev of events) {
      window.addEventListener(ev, recordActivity, { passive: true });
    }
    document.addEventListener('visibilitychange', handleVisibility);

    const interval = window.setInterval(() => {
      const elapsed = Date.now() - lastActivityRef.current;
      const remainingMs = timeoutMs - elapsed;
      if (remainingMs <= 0) {
        window.clearInterval(interval);
        clearSessionActivity(uid);
        setSessionIdleWarningSec(null);
        setSessionExpiredNotice(true);
        setPinUnlocked(false);
        void signOut(auth);
      } else if (remainingMs <= 60_000) {
        setSessionIdleWarningSec(Math.ceil(remainingMs / 1000));
      } else {
        setSessionIdleWarningSec(null);
      }
    }, 1000);

    return () => {
      window.clearInterval(interval);
      for (const ev of events) {
        window.removeEventListener(ev, recordActivity);
      }
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [uid, user?.emailVerified, pinUnlocked, sessionTimeoutMinutes]);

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

  useEffect(() => {
    if (!uid || !profile || !pinUnlocked) return;
    if (profile.dailyReminderEnabled === false) return;
    if (todayExpenseCount >= 3) return;
    void ensureDailyExpenseReminderNotification(uid, todayExpenseCount);
  }, [uid, profile, pinUnlocked, todayExpenseCount]);

  // Handle PWA launcher shortcuts and Android widget deep links (?quick=expense|habits|investments|goals)
  useEffect(() => {
    if (!profile || !pinUnlocked || quickActionHandledRef.current) return;
    const params = new URLSearchParams(window.location.search);
    const quick = params.get('quick');
    if (!quick) return;

    quickActionHandledRef.current = true;
    if (quick === 'expense') {
      setActiveView('overview');
      setEditingTx(null);
      setTxModalOpen(true);
    } else if (quick === 'habits') {
      setActiveView('habits');
    } else if (quick === 'investments') {
      setActiveView('investments');
    } else if (quick === 'goals') {
      setActiveView('goals');
    }

    try {
      window.history.replaceState({}, '', window.location.pathname);
    } catch {
      // Ignore history error
    }
  }, [profile, pinUnlocked]);

  // Push compact widget metrics to Android companion bridge when embedded in APK
  useEffect(() => {
    if (!profile || !pinUnlocked) return;
    const win = window as Window & {
      LedgerLoopAndroid?: { syncWidgetData?: (payload: string) => void };
    };
    if (win.LedgerLoopAndroid?.syncWidgetData) {
      try {
        win.LedgerLoopAndroid.syncWidgetData(
          JSON.stringify({
            todayCheckins: Math.min(3, todayExpenseCount),
            streak: profile.currentStreak,
            xp: profile.xp,
            monthSpent: formatMoney(monthStats.spentCents, profile.currency, true),
          }),
        );
      } catch {
        // Ignore bridge error outside Android WebView
      }
    }
  }, [profile, pinUnlocked, todayExpenseCount, monthStats.spentCents]);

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
            body: 'Open LedgerLoop morning, afternoon, and evening to log your expenses.',
          });
          showToast('Daily reminders enabled', 'Browser alerts and in-app reminders are turned on.');
          return;
        }
      } catch {
        // Fallback to in-app reminder confirmation
      }
    }
    showToast('In-app reminders enabled', 'Check the bell icon for your 3-slot daily progress.');
  }

  async function evaluateBadgesAfterAction() {
    if (!uid || !profile) return;
    const newly = await syncUnlockedBadges(
      uid,
      { profile, transactions, habits, habitLogs, goals },
      badges,
    );
    if (newly.length > 0) {
      showToast(`Badge earned: ${newly[0]}`, newly.length > 1 ? `+${newly.length - 1} more` : undefined);
    }
  }

  async function handleDailyCheckin() {
    if (!uid || !profile) return;
    setBusyAction('checkin');
    try {
      const res = await performDailyCheckin(uid, profile);
      if (res.xpAwarded > 0) {
        showToast(
          `Checked in (+${res.xpAwarded} XP)`,
          res.usedFreeze
            ? `Streak shield protected your ${res.newStreak}-day streak.`
            : `${res.newStreak}-day streak active.`,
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
          `Goal reached: ${res.completedGoalTitle}`,
          `Unlocked "${res.rewardUnlocked}" · +${res.xpEarned} XP`,
        );
      } else {
        showToast(
          `Completed: ${habit.title} (+${res.xpEarned} XP)`,
          res.savedCents > 0
            ? `${formatMoney(res.savedCents, profile.currency)} added to your savings jar`
            : undefined,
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
        `Goal reached: ${goal.title}`,
        `Reward: ${res.rewardUnlocked} (+${res.xpEarned} XP)`,
      );
    } else {
      showToast(`Added ${formatMoney(amountCents, profile.currency)}`, `+${res.xpEarned} XP toward ${goal.title}`);
    }
    await evaluateBadgesAfterAction();
  }

  async function handleContributeInvestment(account: InvestmentAccount, amountCents: number) {
    if (!uid || !profile) return;
    const res = await contributeToInvestment(uid, profile, account, amountCents);
    showToast(
      `Invested ${formatMoney(amountCents, profile.currency)}`,
      `+${res.xpEarned} XP added · ${account.accountName}`,
    );
  }

  async function handleSeedStarter() {
    if (!uid || !profile || profile.demoSeeded) return;
    setBusyAction('seed');
    try {
      await seedStarterWorkspace(uid, profile);
      showToast('Example data loaded', '4 entries, 2 habits, 2 savings jars, and a weekly recap.');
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
          `Weekly recap saved (${getIsoWeekKey()})`,
          'Summary calculated from your 7-day entries.',
        );
      } else {
        showToast(`Weekly recap ready (${getIsoWeekKey()})`, 'Open the bell icon to read your 7-day breakdown.');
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
      <div className="min-h-screen bg-[#F6F5F1] dark:bg-[#111214] flex items-center justify-center">
        <div className="text-sm font-medium text-stone-500 dark:text-zinc-400">
          Loading LedgerLoop...
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <OfflineIndicator />
        <AuthScreen
          language={language}
          theme={theme}
          sessionExpiredNotice={sessionExpiredNotice}
          canInstallApp={canPromptInstall}
          onTriggerInstallApp={() => {
            void promptInstall();
          }}
          onChangeLanguage={handleLanguageChange}
          onToggleTheme={handleToggleTheme}
          onAuthComplete={() => {
            justAuthenticatedRef.current = true;
            setSessionExpiredNotice(false);
          }}
        />
      </>
    );
  }

  if (!user.emailVerified) {
    return (
      <>
        <OfflineIndicator />
        <EmailVerificationGate
          user={user}
          onVerified={() => {
            setVerificationTick((n) => n + 1);
            void ensureUserProfile(user);
          }}
        />
      </>
    );
  }

  if (hasPin && !pinUnlocked) {
    return (
      <>
        <OfflineIndicator />
        <PinLockScreen
          uid={user.uid}
          displayName={user.displayName || user.email?.split('@')[0] || 'Member'}
          email={user.email || ''}
          onUnlock={() => {
            lastActivityRef.current = Date.now();
            touchSessionActivity(user.uid, lastActivityRef.current);
            setPinUnlocked(true);
          }}
          onSwitchAccount={async () => {
            clearSessionActivity(user.uid);
            setPinUnlocked(false);
            await signOut(auth);
          }}
        />
      </>
    );
  }

  if (!profile) {
    return (
      <div className="min-h-screen bg-[#F6F5F1] dark:bg-[#111214] flex items-center justify-center">
        <div className="text-sm font-medium text-stone-500 dark:text-zinc-400">
          Loading your account...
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
    <div className="min-h-screen bg-[#F6F5F1] dark:bg-[#111214] text-stone-900 dark:text-zinc-100 flex transition-colors">
      {/* Desktop Sidebar (256px) */}
      <aside className="hidden lg:flex lg:w-[256px] lg:flex-col bg-white dark:bg-zinc-900 border-r border-stone-200 dark:border-zinc-800 shrink-0">
        <div className="px-5 py-4 border-b border-stone-200 dark:border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <BrandMark className="w-6 h-6" />
            <span className="text-base font-display font-bold tracking-tight text-stone-900 dark:text-zinc-100">
              {t.appName}
            </span>
          </div>
          <button
            type="button"
            onClick={handleToggleTheme}
            aria-label={theme === 'dark' ? t.lightMode : t.darkMode}
            className="p-1.5 text-stone-500 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-100 rounded-md hover:bg-stone-100 dark:hover:bg-zinc-800 cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>

        <nav className="flex-1 p-3.5 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                    : 'text-stone-600 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-100 hover:bg-stone-100/80 dark:hover:bg-zinc-800/70'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}

          <div className="pt-4 mt-4 border-t border-stone-200/80 dark:border-zinc-800 space-y-2">
            <button
              type="button"
              onClick={() => setTourOpen(true)}
              className="w-full flex items-center gap-3 px-3 py-2 text-xs font-medium rounded-lg text-stone-700 dark:text-zinc-300 hover:bg-stone-100/80 dark:hover:bg-zinc-800/70 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Compass className="w-4 h-4 shrink-0 text-emerald-800 dark:text-emerald-400" />
              <span>{t.tourBtn}</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileAppModalOpen(true)}
              className="w-full flex items-center justify-between gap-2 px-3 py-2 text-xs font-medium rounded-lg text-stone-700 dark:text-zinc-300 hover:bg-stone-100/80 dark:hover:bg-zinc-800/70 transition-colors whitespace-nowrap cursor-pointer"
            >
              <span className="flex items-center gap-3">
                <Smartphone className="w-4 h-4 shrink-0 text-emerald-800 dark:text-emerald-400" />
                <span>Phone App &amp; Widgets</span>
              </span>
              {canPromptInstall && (
                <span className="text-[10px] font-mono font-semibold text-emerald-800 dark:text-emerald-400">
                  Install
                </span>
              )}
            </button>

            <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-800 bg-[#FAF9F6] dark:bg-zinc-800/40">
              <Globe2 className="w-3.5 h-3.5 text-stone-500 dark:text-zinc-400 shrink-0" />
              <select
                aria-label={t.languageLabel}
                value={language}
                onChange={(e) => handleLanguageChange(e.target.value as LanguageCode)}
                className="w-full text-xs font-medium bg-transparent text-stone-800 dark:text-zinc-200 focus:outline-none cursor-pointer"
              >
                {(Object.keys(LANGUAGE_META) as LanguageCode[]).map((code) => (
                  <option key={code} value={code} className="bg-white dark:bg-zinc-900">
                    {LANGUAGE_META[code].label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </nav>

        {/* Compact Level & Account Footer */}
        <div className="p-4 border-t border-stone-200 dark:border-zinc-800 space-y-3.5">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-stone-800 dark:text-zinc-200">
                Lv.{levelInfo.level} {levelInfo.rankTitle}
              </span>
              <span className="font-mono tabular-nums text-emerald-800 dark:text-emerald-400">
                {profile.xp} XP
              </span>
            </div>
            <div className="h-1.5 w-full bg-stone-100 dark:bg-zinc-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-700 dark:bg-emerald-500 rounded-full transition-all duration-300"
                style={{ width: `${Math.max(4, levelInfo.pct)}%` }}
              />
            </div>
            <p className="text-[11px] text-stone-500 dark:text-zinc-400 font-mono tabular-nums">
              {profile.streakFreezes} streak shield{profile.streakFreezes === 1 ? '' : 's'}
            </p>
          </div>

          <div className="pt-3 border-t border-stone-100 dark:border-zinc-800 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-stone-900 dark:text-zinc-100 truncate">
                {profile.displayName}
              </p>
              <p className="text-[11px] text-stone-500 dark:text-zinc-400 truncate">{profile.email}</p>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {hasPin && (
                <button
                  type="button"
                  onClick={() => setPinUnlocked(false)}
                  aria-label="Lock app with PIN"
                  title="Lock with PIN"
                  className="p-1.5 text-stone-500 dark:text-zinc-400 hover:text-emerald-800 dark:hover:text-emerald-400 rounded-md hover:bg-stone-100 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  <Lock className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                aria-label={t.preferences}
                className="p-1.5 text-stone-500 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-100 rounded-md hover:bg-stone-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <Settings className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (uid) clearSessionActivity(uid);
                  void signOut(auth);
                }}
                aria-label={t.signOut}
                className="p-1.5 text-stone-500 dark:text-zinc-400 hover:text-red-600 rounded-md hover:bg-stone-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex bg-stone-950/45 dark:bg-black/75">
          <div className="w-72 bg-white dark:bg-zinc-900 h-full border-r border-stone-200 dark:border-zinc-800 flex flex-col p-4">
            <div className="flex items-center justify-between pb-4 border-b border-stone-200 dark:border-zinc-800">
              <div className="flex items-center gap-2">
                <BrandMark className="w-5 h-5" />
                <span className="text-base font-display font-bold text-stone-900 dark:text-zinc-100">
                  {t.appName}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 text-stone-500 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-100"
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
                        ? 'bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                        : 'text-stone-600 dark:text-zinc-300'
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
                className="w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg text-emerald-800 dark:text-emerald-400"
              >
                <Compass className="w-4 h-4" />
                <span>{t.tourBtn}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setMobileAppModalOpen(true);
                }}
                className="w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg text-stone-700 dark:text-zinc-200"
              >
                <Smartphone className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                <span>Phone App &amp; Widgets</span>
              </button>
            </nav>

            <div className="py-3 border-t border-stone-200 dark:border-zinc-800 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <select
                  aria-label={t.languageLabel}
                  value={language}
                  onChange={(e) => handleLanguageChange(e.target.value as LanguageCode)}
                  className="flex-1 px-2.5 py-1.5 text-xs font-medium border border-stone-200 dark:border-zinc-700 rounded-lg bg-[#FAF9F6] dark:bg-zinc-800 text-stone-800 dark:text-zinc-100"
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
                  className="p-2 rounded-lg border border-stone-200 dark:border-zinc-700 text-stone-700 dark:text-zinc-200"
                >
                  {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                </button>
              </div>
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setSettingsOpen(true);
                  }}
                  className="text-xs font-medium text-stone-700 dark:text-zinc-300"
                >
                  {t.preferences}
                </button>
                {hasPin && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setPinUnlocked(false);
                    }}
                    className="text-xs font-medium text-emerald-800 dark:text-emerald-400"
                  >
                    Lock PIN
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (uid) clearSessionActivity(uid);
                    void signOut(auth);
                  }}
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
        <OfflineIndicator />

        {sessionIdleWarningSec !== null && (
          <div className="bg-amber-50 dark:bg-amber-950/60 border-b border-amber-200 dark:border-amber-800 px-4 sm:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="font-medium text-amber-900 dark:text-amber-200">
              Your session will auto-logout in{' '}
              <strong className="font-mono tabular-nums">{sessionIdleWarningSec}s</strong> due to inactivity.
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  lastActivityRef.current = Date.now();
                  if (uid) touchSessionActivity(uid, lastActivityRef.current);
                  setSessionIdleWarningSec(null);
                }}
                className="px-3 py-1 font-semibold rounded-md bg-stone-900 dark:bg-emerald-700 text-white cursor-pointer"
              >
                Stay Signed In
              </button>
              <button
                type="button"
                onClick={() => {
                  if (uid) clearSessionActivity(uid);
                  void signOut(auth);
                }}
                className="px-2.5 py-1 font-medium text-amber-900 dark:text-amber-200 hover:underline cursor-pointer"
              >
                Sign out now
              </button>
            </div>
          </div>
        )}

        {/* Top Bar: Single row, 3 clean zones */}
        <header className="sticky top-0 z-30 bg-[#F6F5F1]/90 dark:bg-[#111214]/90 backdrop-blur-xs border-b border-stone-200 dark:border-zinc-800 px-4 sm:px-8 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-2 -ml-2 text-stone-600 dark:text-zinc-300 hover:text-stone-900 dark:hover:text-zinc-100 rounded-lg"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm truncate">
              <span className="text-stone-500 dark:text-zinc-400 hidden sm:inline truncate">
                {friendlyGreeting}, {firstName}
              </span>
              <span className="text-stone-300 dark:text-zinc-700 hidden sm:inline">/</span>
              <h1 className="font-display font-semibold text-stone-900 dark:text-zinc-100 truncate">
                {viewTitle}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden md:inline-flex items-center gap-1.5 text-xs font-mono tabular-nums text-stone-600 dark:text-zinc-400">
              {profile.currentStreak}d streak · {profile.xp.toLocaleString()} XP
            </span>

            <button
              type="button"
              onClick={() => setNotifOpen(true)}
              aria-label="Open reminders and weekly recaps"
              className="relative p-2 text-stone-600 dark:text-zinc-300 hover:text-stone-900 dark:hover:text-zinc-100 rounded-lg hover:bg-stone-200/60 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[17px] h-[17px] px-1 rounded-full bg-emerald-800 dark:bg-emerald-600 text-white text-[10px] font-mono font-semibold flex items-center justify-center">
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
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-700 dark:hover:bg-emerald-600 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{t.addExpenseBtn}</span>
            </button>
          </div>
        </header>

        {/* Quiet Action Toast */}
        {toast && (
          <div className="fixed bottom-5 right-5 z-50 max-w-sm bg-stone-900 dark:bg-zinc-800 text-white rounded-xl px-4 py-3 border border-stone-800 dark:border-zinc-700 shadow-lg flex items-start gap-3">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold">{toast.title}</p>
              {toast.detail && <p className="text-[11px] text-stone-300 mt-0.5">{toast.detail}</p>}
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Dismiss notification"
              className="text-stone-400 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <main className="flex-1 w-full max-w-[1180px] mx-auto px-4 sm:px-8 py-7 space-y-6">
          {/* OVERVIEW */}
          {activeView === 'overview' && (
            <>
              {/* First-time Example Data Bar (shown only if user hasn't added anything yet) */}
              {!profile.demoSeeded && transactions.length === 0 && habits.length === 0 && (
                <section className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <p className="text-xs text-stone-600 dark:text-zinc-400">
                    New here? Watch the quick walkthrough or load a small set of example transactions and habits.
                  </p>
                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setTourOpen(true)}
                      className="px-3.5 py-1.5 text-xs font-medium text-stone-700 dark:text-zinc-200 border border-stone-200 dark:border-zinc-700 rounded-lg hover:bg-stone-50 dark:hover:bg-zinc-800 whitespace-nowrap cursor-pointer"
                    >
                      {t.watchVideoTour}
                    </button>
                    <button
                      type="button"
                      onClick={handleSeedStarter}
                      disabled={busyAction === 'seed'}
                      className="px-3.5 py-1.5 text-xs font-semibold text-white bg-stone-900 dark:bg-emerald-700 hover:bg-stone-800 dark:hover:bg-emerald-600 rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
                    >
                      {busyAction === 'seed' ? 'Loading...' : t.loadStarter}
                    </button>
                  </div>
                </section>
              )}

              {/* Unified Daily Rhythm + Financial Summary Sheet (eliminates stacked card fatigue) */}
              <section className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl overflow-hidden">
                {/* Top Strip: 3x Daily Check-In + Streak Check-In */}
                <div className="p-5 flex flex-col xl:flex-row xl:items-center justify-between gap-5 border-b border-stone-200 dark:border-zinc-800">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-sm font-display font-semibold text-stone-900 dark:text-zinc-100">
                        {t.dailyRhythmTitle}
                      </h2>
                      <span className="text-xs font-mono tabular-nums text-emerald-800 dark:text-emerald-400 font-semibold">
                        {Math.min(3, todayExpenseCount)}/3 today
                      </span>
                    </div>
                    <p className="text-xs text-stone-600 dark:text-zinc-400">
                      {todayExpenseCount >= 3 ? t.dailyRhythmGoalMet : t.dailyRhythmSubtitle}
                    </p>
                  </div>

                  {/* Inline Hairline-Divided 3x Slots + Actions (zero nested cards) */}
                  <div className="flex flex-wrap items-center gap-3 shrink-0">
                    <div className="inline-flex items-center divide-x divide-stone-200 dark:divide-zinc-700 border border-stone-200 dark:border-zinc-700 rounded-lg overflow-hidden bg-[#FAF9F6] dark:bg-zinc-800/50">
                      {dailySlots.map((slot) => (
                        <button
                          key={slot.label}
                          type="button"
                          onClick={() => {
                            if (!slot.filled) {
                              setEditingTx(null);
                              setTxModalOpen(true);
                            }
                          }}
                          className={`px-3 py-1.5 text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                            slot.filled
                              ? 'text-emerald-800 dark:text-emerald-400 bg-emerald-50/70 dark:bg-emerald-950/35 cursor-default'
                              : 'text-stone-600 dark:text-zinc-300 hover:text-stone-900 dark:hover:text-white cursor-pointer'
                          }`}
                        >
                          {slot.filled ? (
                            <Check className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                          ) : (
                            <Plus className="w-3 h-3 text-stone-400" />
                          )}
                          <span>{slot.label}</span>
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={handleEnable3xReminders}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-stone-700 dark:text-zinc-200 border border-stone-200 dark:border-zinc-700 rounded-lg hover:bg-stone-50 dark:hover:bg-zinc-800 whitespace-nowrap cursor-pointer"
                    >
                      <Bell className="w-3.5 h-3.5" />
                      {browserNotifGranted ? t.remindersActive : t.enableReminders}
                    </button>

                    {checkedInToday ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-800 dark:text-emerald-300">
                        <CalendarCheck2 className="w-3.5 h-3.5" />
                        {t.checkedInToday}
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={handleDailyCheckin}
                        disabled={busyAction === 'checkin'}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-stone-900 dark:bg-emerald-700 hover:bg-stone-800 dark:hover:bg-emerald-600 rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
                      >
                        <CalendarCheck2 className="w-3.5 h-3.5" />
                        {busyAction === 'checkin' ? 'Saving...' : t.claimCheckin}
                      </button>
                    )}
                  </div>
                </div>

                {/* Unified 4-Column Financial Strip */}
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-stone-200 dark:divide-zinc-800">
                  <div className="p-5">
                    <p className="text-xs font-medium text-stone-500 dark:text-zinc-400">
                      {t.kpiMonthlySpend}
                    </p>
                    <p className="text-2xl font-mono tabular-nums font-semibold text-stone-900 dark:text-zinc-100 mt-1.5">
                      {formatMoney(monthStats.spentCents, profile.currency)}
                    </p>
                    <p
                      className={`text-xs font-mono tabular-nums mt-1.5 ${
                        budgetPct > 100
                          ? 'text-red-600 dark:text-red-400'
                          : budgetPct > 85
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-emerald-800 dark:text-emerald-400'
                      }`}
                    >
                      {budgetPct}% of {formatMoney(profile.monthlyBudgetCents, profile.currency, true)}
                    </p>
                  </div>

                  <div className="p-5">
                    <p className="text-xs font-medium text-stone-500 dark:text-zinc-400">
                      {t.kpiNetCashflow}
                    </p>
                    <p
                      className={`text-2xl font-mono tabular-nums font-semibold mt-1.5 ${
                        monthStats.netCents >= 0
                          ? 'text-emerald-800 dark:text-emerald-400'
                          : 'text-red-600 dark:text-red-400'
                      }`}
                    >
                      {monthStats.netCents >= 0 ? '+' : ''}
                      {formatMoney(monthStats.netCents, profile.currency)}
                    </p>
                    <p className="text-xs font-mono tabular-nums text-stone-500 dark:text-zinc-400 mt-1.5">
                      Income {formatMoney(monthStats.incomeCents, profile.currency, true)}
                    </p>
                  </div>

                  <div className="p-5">
                    <p className="text-xs font-medium text-stone-500 dark:text-zinc-400">
                      {t.kpiHabitSavings}
                    </p>
                    <p className="text-2xl font-mono tabular-nums font-semibold text-stone-900 dark:text-zinc-100 mt-1.5">
                      {formatMoney(profile.totalHabitSavedCents, profile.currency)}
                    </p>
                    <p className="text-xs font-mono tabular-nums text-stone-500 dark:text-zinc-400 mt-1.5">
                      {profile.totalHabitsCompleted} habits completed
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setActiveView('investments')}
                    className="text-left p-5 hover:bg-[#FAF9F6] dark:hover:bg-zinc-800/40 transition-colors cursor-pointer"
                  >
                    <p className="text-xs font-medium text-stone-500 dark:text-zinc-400">
                      {t.kpiInvestments}
                    </p>
                    <p className="text-2xl font-mono tabular-nums font-semibold text-stone-900 dark:text-zinc-100 mt-1.5">
                      {formatMoney(totalInvestedValueCents, profile.currency)}
                    </p>
                    <p className="text-xs text-stone-500 dark:text-zinc-400 mt-1.5">
                      {investments.length} {investments.length === 1 ? 'account' : 'accounts'} · Lv.{levelInfo.level}
                    </p>
                  </button>
                </div>
              </section>

              {/* Main 2-Column Workspace Grid */}
              <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-7 space-y-6">
                  <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-6">
                    <div className="flex items-center justify-between gap-4 mb-5">
                      <div>
                        <h2 className="text-base font-display font-semibold text-stone-900 dark:text-zinc-100">
                          14-Day Spend &amp; Habit Pace
                        </h2>
                        <p className="text-xs text-stone-500 dark:text-zinc-400 mt-0.5">
                          Daily outlays compared with your monthly pace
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

                  {/* Today's Habits Quick Checkoff */}
                  <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-6">
                    <div className="flex items-center justify-between gap-4 mb-4">
                      <div>
                        <h2 className="text-base font-display font-semibold text-stone-900 dark:text-zinc-100">
                          Today’s Habits
                        </h2>
                        <p className="text-xs text-stone-500 dark:text-zinc-400 mt-0.5">
                          Money, Personal &amp; Fitness · {completedTodayCount}/{activeHabits.length} done
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingHabit(null);
                          setHabitModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-stone-700 dark:text-zinc-200 border border-stone-200 dark:border-zinc-700 rounded-lg hover:bg-stone-50 dark:hover:bg-zinc-800 whitespace-nowrap cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        {t.addHabitBtn}
                      </button>
                    </div>

                    {activeHabits.length === 0 ? (
                      <div className="py-8 text-center border-t border-stone-100 dark:border-zinc-800">
                        <p className="text-sm font-medium text-stone-800 dark:text-zinc-200">
                          No habits added yet
                        </p>
                        <p className="text-xs text-stone-500 dark:text-zinc-400 mt-1 mb-4">
                          Add a daily Money, Personal, or Fitness habit.
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingHabit(null);
                            setHabitModalOpen(true);
                          }}
                          className="px-3.5 py-2 text-xs font-semibold text-white bg-emerald-800 rounded-lg hover:bg-emerald-900 cursor-pointer"
                        >
                          {t.addHabitBtn}
                        </button>
                      </div>
                    ) : (
                      <div className="divide-y divide-stone-100 dark:divide-zinc-800">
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
                                  className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                                    doneToday
                                      ? 'bg-emerald-700 border-emerald-700 text-white'
                                      : 'border-stone-300 dark:border-zinc-600 hover:border-emerald-700 bg-white dark:bg-zinc-800'
                                  }`}
                                >
                                  {doneToday && <Check className="w-3.5 h-3.5" />}
                                </button>
                                <div className="min-w-0">
                                  <p
                                    className={`text-sm font-medium ${
                                      doneToday
                                        ? 'line-through text-stone-400 dark:text-zinc-500'
                                        : 'text-stone-900 dark:text-zinc-100'
                                    }`}
                                  >
                                    {habit.title}
                                  </p>
                                  <p className="text-xs text-stone-500 dark:text-zinc-400 mt-0.5 truncate">
                                    {habitCategoryLabel(habit.category, t)} · {habit.currentStreak}d · +{habit.xpReward} XP
                                    {habit.estimatedSaveCents > 0 &&
                                      ` · ${formatMoney(habit.estimatedSaveCents, profile.currency, true)}`}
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
                                    ? 'text-emerald-800 dark:text-emerald-400 cursor-default'
                                    : 'text-stone-700 dark:text-zinc-200 border border-stone-200 dark:border-zinc-700 hover:bg-stone-50 dark:hover:bg-zinc-800 cursor-pointer'
                                }`}
                              >
                                {doneToday ? 'Done' : isBusy ? 'Saving...' : 'Check off'}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                {/* Right 5 cols */}
                <div className="lg:col-span-5 space-y-6">
                  <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-6">
                    <div className="flex items-center justify-between gap-4 mb-4">
                      <div>
                        <h2 className="text-base font-display font-semibold text-stone-900 dark:text-zinc-100">
                          {t.navGoals}
                        </h2>
                        <p className="text-xs text-stone-500 dark:text-zinc-400 mt-0.5">
                          Rewards unlock at 100%
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setGoalModalOpen(true)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-stone-700 dark:text-zinc-200 border border-stone-200 dark:border-zinc-700 rounded-lg hover:bg-stone-50 dark:hover:bg-zinc-800 whitespace-nowrap cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        {t.newGoalBtn}
                      </button>
                    </div>

                    {goals.length === 0 ? (
                      <div className="py-6 text-center border-t border-stone-100 dark:border-zinc-800">
                        <p className="text-sm font-medium text-stone-800 dark:text-zinc-200">
                          No savings jars yet
                        </p>
                        <p className="text-xs text-stone-500 dark:text-zinc-400 mt-1 mb-3">
                          Create a target paired with a personal reward.
                        </p>
                        <button
                          type="button"
                          onClick={() => setGoalModalOpen(true)}
                          className="px-3.5 py-2 text-xs font-semibold text-white bg-stone-900 dark:bg-emerald-700 rounded-lg cursor-pointer"
                        >
                          {t.newGoalBtn}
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
                              className="space-y-2 pb-4 border-b border-stone-100 dark:border-zinc-800 last:border-b-0 last:pb-0"
                            >
                              <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                  <p className="text-sm font-semibold text-stone-900 dark:text-zinc-100 truncate">
                                    {goal.title}
                                  </p>
                                  <p className="text-xs text-stone-500 dark:text-zinc-400 mt-0.5 truncate">
                                    Reward: {goal.rewardTitle} · +{goal.xpBonus} XP
                                  </p>
                                </div>
                                {!isCompleted ? (
                                  <button
                                    type="button"
                                    onClick={() => setContributingGoal(goal)}
                                    className="px-2.5 py-1 text-xs font-medium text-emerald-800 dark:text-emerald-300 border border-stone-200 dark:border-zinc-700 hover:border-emerald-700 rounded-md shrink-0 whitespace-nowrap cursor-pointer"
                                  >
                                    + Deposit
                                  </button>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 dark:text-emerald-400 shrink-0">
                                    <Trophy className="w-3.5 h-3.5" />
                                    Reached
                                  </span>
                                )}
                              </div>

                              <div className="h-2 w-full bg-stone-100 dark:bg-zinc-800 rounded-full overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all duration-300 ${
                                    isCompleted ? 'bg-emerald-700' : 'bg-stone-900 dark:bg-emerald-500'
                                  }`}
                                  style={{ width: `${Math.max(3, pct)}%` }}
                                />
                              </div>

                              <div className="flex items-center justify-between text-xs font-mono tabular-nums text-stone-500 dark:text-zinc-400">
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

                  {/* Weekly Recap Card */}
                  <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-6 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <h2 className="text-base font-display font-semibold text-stone-900 dark:text-zinc-100">
                        Weekly Recap
                      </h2>
                      <button
                        type="button"
                        onClick={() => handleGenerateDigest()}
                        disabled={busyAction === 'digest'}
                        className="text-xs font-medium text-emerald-800 dark:text-emerald-400 hover:underline cursor-pointer whitespace-nowrap"
                      >
                        {busyAction === 'digest' ? 'Updating...' : 'Update'}
                      </button>
                    </div>

                    {latestWeeklySummary ? (
                      <div className="space-y-3">
                        <p className="text-xs font-mono tabular-nums text-stone-500 dark:text-zinc-400">
                          {latestWeeklySummary.title}
                        </p>
                        <p className="text-xs text-stone-600 dark:text-zinc-300 leading-relaxed">
                          {latestWeeklySummary.body}
                        </p>
                        <div className="pt-3 border-t border-stone-100 dark:border-zinc-800 grid grid-cols-3 gap-2 text-xs">
                          <div>
                            <span className="text-stone-500 dark:text-zinc-400 block">7d Spend</span>
                            <span className="font-mono tabular-nums font-semibold text-stone-900 dark:text-zinc-100">
                              {formatMoney(latestWeeklySummary.spentCents, profile.currency, true)}
                            </span>
                          </div>
                          <div>
                            <span className="text-stone-500 dark:text-zinc-400 block">Saved</span>
                            <span className="font-mono tabular-nums font-semibold text-emerald-800 dark:text-emerald-400">
                              {formatMoney(latestWeeklySummary.savedCents, profile.currency, true)}
                            </span>
                          </div>
                          <div>
                            <span className="text-stone-500 dark:text-zinc-400 block">Habits</span>
                            <span className="font-mono tabular-nums font-semibold text-stone-900 dark:text-zinc-100">
                              {latestWeeklySummary.habitsCount}
                            </span>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="py-2 space-y-2">
                        <p className="text-xs text-stone-600 dark:text-zinc-400">
                          Summarize your last 7 days of spending, habits, and savings.
                        </p>
                        <button
                          type="button"
                          onClick={() => handleGenerateDigest()}
                          disabled={busyAction === 'digest'}
                          className="px-3.5 py-2 text-xs font-semibold text-white bg-stone-900 dark:bg-emerald-700 rounded-lg hover:bg-stone-800 dark:hover:bg-emerald-600 cursor-pointer"
                        >
                          Create recap
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Category Spending Pacing */}
                  <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-6 space-y-4">
                    <h2 className="text-base font-display font-semibold text-stone-900 dark:text-zinc-100">
                      Where Your Money Went
                    </h2>
                    <CategoryBreakdownList transactions={transactions} currency={profile.currency} />
                  </div>
                </div>
              </section>

              {/* Recent Entries Table */}
              <section className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl overflow-hidden">
                <div className="px-6 py-4 border-b border-stone-200 dark:border-zinc-800 flex items-center justify-between gap-4">
                  <h2 className="text-base font-display font-semibold text-stone-900 dark:text-zinc-100">
                    Recent Entries
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveView('transactions')}
                    className="text-xs font-medium text-emerald-800 dark:text-emerald-400 hover:underline cursor-pointer"
                  >
                    See all
                  </button>
                </div>
                {transactions.length === 0 ? (
                  <div className="p-8 text-center">
                    <p className="text-sm font-medium text-stone-800 dark:text-zinc-200">
                      No expenses logged yet
                    </p>
                    <p className="text-xs text-stone-500 dark:text-zinc-400 mt-1 mb-4">
                      Add your first expense or income entry to start your daily log.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingTx(null);
                        setTxModalOpen(true);
                      }}
                      className="px-4 py-2 text-xs font-semibold text-white bg-emerald-800 dark:bg-emerald-700 rounded-lg cursor-pointer"
                    >
                      {t.addExpenseBtn}
                    </button>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-stone-200 dark:border-zinc-800 text-[11px] font-medium text-stone-500 dark:text-zinc-400">
                          <th className="py-2.5 px-6">Place / Source</th>
                          <th className="py-2.5 px-4">Category</th>
                          <th className="py-2.5 px-4">Date</th>
                          <th className="py-2.5 px-6 text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-100 dark:divide-zinc-800 text-sm">
                        {transactions.slice(0, 6).map((tx) => (
                          <tr
                            key={tx.id}
                            className="hover:bg-[#FAF9F6] dark:hover:bg-zinc-800/50 transition-colors"
                          >
                            <td className="py-2.5 px-6">
                              <span className="font-medium text-stone-900 dark:text-zinc-100 block">
                                {tx.merchant}
                              </span>
                              {tx.note && (
                                <span className="text-xs text-stone-500 dark:text-zinc-400">
                                  {tx.note}
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-4 text-xs text-stone-600 dark:text-zinc-400">
                              {tx.category} · {tx.isEssential ? 'Essential' : 'Extra'}
                            </td>
                            <td className="py-2.5 px-4 text-xs font-mono tabular-nums text-stone-500 dark:text-zinc-400">
                              {tx.occurredOn}
                            </td>
                            <td
                              className={`py-2.5 px-6 text-right font-mono tabular-nums font-semibold ${
                                tx.type === 'income'
                                  ? 'text-emerald-800 dark:text-emerald-400'
                                  : 'text-stone-900 dark:text-zinc-100'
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

          {/* SPENDING VIEW */}
          {activeView === 'transactions' && (
            <div className="space-y-6">
              <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-3 flex-1">
                  <div className="relative flex-1 min-w-[200px] max-w-xs">
                    <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={txSearch}
                      onChange={(e) => setTxSearch(e.target.value)}
                      placeholder="Search place or note..."
                      className="w-full pl-9 pr-3 py-2 text-xs bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-100 border border-stone-200 dark:border-zinc-700 rounded-lg focus:outline-none focus:border-emerald-700"
                    />
                  </div>

                  <div className="flex items-center gap-1 p-1 bg-stone-200/70 dark:bg-zinc-800 rounded-lg">
                    {(['all', 'expense', 'income'] as const).map((filterVal) => (
                      <button
                        key={filterVal}
                        type="button"
                        onClick={() => setTxTypeFilter(filterVal)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize cursor-pointer ${
                          txTypeFilter === filterVal
                            ? 'bg-white dark:bg-zinc-900 text-stone-900 dark:text-zinc-100 shadow-xs'
                            : 'text-stone-600 dark:text-zinc-400'
                        }`}
                      >
                        {filterVal}
                      </button>
                    ))}
                  </div>

                  <select
                    value={txCategoryFilter}
                    onChange={(e) => setTxCategoryFilter(e.target.value)}
                    className="px-3 py-2 text-xs border border-stone-200 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-100"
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
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-stone-700 dark:text-zinc-200 border border-stone-200 dark:border-zinc-700 rounded-lg hover:bg-stone-50 dark:hover:bg-zinc-800 cursor-pointer disabled:opacity-50"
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
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-700 dark:hover:bg-emerald-600 rounded-lg cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {t.addExpenseBtn}
                  </button>
                </div>
              </div>

              <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl overflow-hidden">
                {filteredTransactions.length === 0 ? (
                  <div className="p-10 text-center space-y-2">
                    <p className="text-sm font-medium text-stone-800 dark:text-zinc-200">
                      No matching entries
                    </p>
                    <p className="text-xs text-stone-500 dark:text-zinc-400">
                      Try clearing your search filters or add a new entry.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-stone-200 dark:border-zinc-800 text-[11px] font-medium text-stone-500 dark:text-zinc-400">
                          <th className="py-3 px-6">Place / Source</th>
                          <th className="py-3 px-4">Category</th>
                          <th className="py-3 px-4">Date</th>
                          <th className="py-3 px-4 text-right">Amount</th>
                          <th className="py-3 px-6 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-100 dark:divide-zinc-800 text-sm">
                        {filteredTransactions.map((tx) => (
                          <tr
                            key={tx.id}
                            className="hover:bg-[#FAF9F6] dark:hover:bg-zinc-800/50 transition-colors"
                          >
                            <td className="py-2.5 px-6">
                              <span className="font-medium text-stone-900 dark:text-zinc-100 block">
                                {tx.merchant}
                              </span>
                              {tx.note && (
                                <span className="text-xs text-stone-500 dark:text-zinc-400">
                                  {tx.note}
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-4 text-xs text-stone-600 dark:text-zinc-400">
                              {tx.category} · {tx.type === 'income' ? 'Income' : tx.isEssential ? 'Essential' : 'Extra'}
                            </td>
                            <td className="py-2.5 px-4 text-xs font-mono tabular-nums text-stone-500 dark:text-zinc-400">
                              {tx.occurredOn}
                            </td>
                            <td
                              className={`py-2.5 px-4 text-right font-mono tabular-nums font-semibold ${
                                tx.type === 'income'
                                  ? 'text-emerald-800 dark:text-emerald-400'
                                  : 'text-stone-900 dark:text-zinc-100'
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
                                  className="p-1.5 text-stone-400 hover:text-stone-900 dark:hover:text-zinc-100 rounded hover:bg-stone-100 dark:hover:bg-zinc-800 cursor-pointer"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  aria-label={`Delete ${tx.merchant}`}
                                  onClick={() => deleteTransaction(uid!, tx.id)}
                                  className="p-1.5 text-stone-400 hover:text-red-600 rounded hover:bg-stone-100 dark:hover:bg-zinc-800 cursor-pointer"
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
                <div className="lg:col-span-5 bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-6 space-y-5">
                  <div>
                    <h2 className="text-base font-display font-semibold text-stone-900 dark:text-zinc-100">
                      Streaks &amp; Consistency
                    </h2>
                    <p className="text-xs text-stone-500 dark:text-zinc-400 mt-1">
                      Money, Personal, and Fitness routines tracked together.
                    </p>
                  </div>

                  <div className="grid grid-cols-3 gap-4 py-4 border-y border-stone-100 dark:border-zinc-800">
                    <div>
                      <span className="text-xs text-stone-500 dark:text-zinc-400 block">Current</span>
                      <span className="text-xl font-mono tabular-nums font-semibold text-amber-700 dark:text-amber-400">
                        {profile.currentStreak}d
                      </span>
                    </div>
                    <div>
                      <span className="text-xs text-stone-500 dark:text-zinc-400 block">Best</span>
                      <span className="text-xl font-mono tabular-nums font-semibold text-stone-900 dark:text-zinc-100">
                        {profile.longestStreak}d
                      </span>
                    </div>
                    <div>
                      <span className="text-xs text-stone-500 dark:text-zinc-400 block">Shields</span>
                      <span className="text-xl font-mono tabular-nums font-semibold text-emerald-800 dark:text-emerald-400">
                        {profile.streakFreezes}
                      </span>
                    </div>
                  </div>

                  <ConsistencyHeatmap habitLogs={habitLogs} transactions={transactions} />
                </div>

                <div className="lg:col-span-7 bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <h2 className="text-base font-display font-semibold text-stone-900 dark:text-zinc-100">
                        Your Habits
                      </h2>
                      <p className="text-xs text-stone-500 dark:text-zinc-400 mt-0.5">
                        {completedTodayCount} of {activeHabits.length} completed today
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingHabit(null);
                        setHabitModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-700 dark:hover:bg-emerald-600 rounded-lg cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      {t.addHabitBtn}
                    </button>
                  </div>

                  <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-stone-200/70 dark:bg-zinc-800 rounded-lg">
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
                            ? 'bg-white dark:bg-zinc-900 text-stone-900 dark:text-zinc-100 shadow-xs'
                            : 'text-stone-600 dark:text-zinc-400'
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>

                  {filteredHabits.length === 0 ? (
                    <div className="py-10 text-center border-t border-stone-100 dark:border-zinc-800">
                      <p className="text-sm font-medium text-stone-800 dark:text-zinc-200">
                        No habits in this category yet
                      </p>
                      <p className="text-xs text-stone-500 dark:text-zinc-400 mt-1">
                        Create a Money, Personal, or Fitness habit to start building daily streaks.
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y divide-stone-100 dark:divide-zinc-800">
                      {filteredHabits.map((habit) => {
                        const doneToday = habit.lastCompletedOn === today;
                        const linkedGoal = goals.find((g) => g.id === habit.linkedGoalId);
                        const catLabel = habitCategoryLabel(habit.category, t);
                        return (
                          <div key={habit.id} className="py-4 flex items-start justify-between gap-4">
                            <div className="space-y-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
                                  {habit.title}
                                </h3>
                                <span className="text-xs font-mono tabular-nums text-amber-700 dark:text-amber-400">
                                  {catLabel} · {habit.currentStreak}d
                                </span>
                              </div>
                              {habit.description && (
                                <p className="text-xs text-stone-600 dark:text-zinc-400">
                                  {habit.description}
                                </p>
                              )}
                              <p className="text-xs text-stone-500 dark:text-zinc-400 font-mono tabular-nums">
                                {habit.frequency} · +{habit.xpReward} XP ·{' '}
                                {habit.estimatedSaveCents > 0
                                  ? `Saves ${formatMoney(habit.estimatedSaveCents, profile.currency, true)}`
                                  : 'Daily habit'}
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
                                    ? 'text-emerald-800 dark:text-emerald-400 cursor-default'
                                    : 'bg-stone-900 dark:bg-emerald-700 text-white hover:bg-stone-800 dark:hover:bg-emerald-600'
                                }`}
                              >
                                {doneToday ? 'Done' : 'Complete'}
                              </button>
                              <button
                                type="button"
                                aria-label={`Edit ${habit.title}`}
                                onClick={() => {
                                  setEditingHabit(habit);
                                  setHabitModalOpen(true);
                                }}
                                className="p-1.5 text-stone-400 hover:text-stone-900 dark:hover:text-zinc-100 rounded hover:bg-stone-100 dark:hover:bg-zinc-800 cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label={`Delete ${habit.title}`}
                                onClick={() => deleteHabit(uid!, habit.id)}
                                className="p-1.5 text-stone-400 hover:text-red-600 rounded hover:bg-stone-100 dark:hover:bg-zinc-800 cursor-pointer"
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
              <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-display font-semibold text-stone-900 dark:text-zinc-100">
                    {t.navGoals} &amp; Rewards
                  </h2>
                  <p className="text-xs text-stone-500 dark:text-zinc-400 mt-0.5">
                    Reach 100% on any goal to unlock its reward, bonus XP, and a streak shield.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setGoalModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-700 dark:hover:bg-emerald-600 rounded-lg cursor-pointer shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  {t.newGoalBtn}
                </button>
              </div>

              {goals.length === 0 ? (
                <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-10 text-center space-y-2">
                  <Target className="w-7 h-7 text-stone-300 dark:text-zinc-600 mx-auto" />
                  <p className="text-sm font-medium text-stone-800 dark:text-zinc-200">
                    No savings jars yet
                  </p>
                  <p className="text-xs text-stone-500 dark:text-zinc-400">
                    Create a target jar and connect daily habits to fill it over time.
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
                        className={`bg-white dark:bg-zinc-900 border rounded-xl p-6 space-y-4 ${
                          isCompleted
                            ? 'border-emerald-300 dark:border-emerald-700'
                            : 'border-stone-200 dark:border-zinc-800'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div className="min-w-0">
                            <p className="text-xs text-stone-500 dark:text-zinc-400">
                              {isCompleted ? 'Completed' : 'Active'} · +{goal.xpBonus} XP
                              {goal.deadline ? ` · Target ${goal.deadline}` : ''}
                            </p>
                            <h3 className="text-lg font-display font-semibold text-stone-900 dark:text-zinc-100 mt-1 truncate">
                              {goal.title}
                            </h3>
                          </div>
                          <button
                            type="button"
                            aria-label={`Delete ${goal.title}`}
                            onClick={() => deleteGoal(uid!, goal.id)}
                            className="p-1.5 text-stone-400 hover:text-red-600 rounded hover:bg-stone-100 dark:hover:bg-zinc-800 cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="space-y-2">
                          <div className="flex items-baseline justify-between text-sm font-mono tabular-nums">
                            <span className="font-semibold text-stone-900 dark:text-zinc-100">
                              {formatMoney(goal.currentCents, profile.currency)}
                            </span>
                            <span className="text-xs text-stone-500 dark:text-zinc-400">
                              of {formatMoney(goal.targetCents, profile.currency)} ({pct}%)
                            </span>
                          </div>
                          <div className="h-2 w-full bg-stone-100 dark:bg-zinc-800 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${
                                isCompleted ? 'bg-emerald-700' : 'bg-stone-900 dark:bg-emerald-500'
                              }`}
                              style={{ width: `${Math.max(3, pct)}%` }}
                            />
                          </div>
                        </div>

                        <div className="pt-3 border-t border-stone-100 dark:border-zinc-800 flex items-center justify-between gap-4">
                          <div className="min-w-0">
                            <span className="text-[11px] text-stone-500 dark:text-zinc-400 block">
                              {isCompleted ? 'Reward Unlocked' : 'Reward'}
                            </span>
                            <span className="text-xs font-semibold text-stone-900 dark:text-zinc-100 truncate block">
                              {goal.rewardTitle}
                            </span>
                            {linkedHabits.length > 0 && (
                              <span className="text-[11px] text-emerald-800 dark:text-emerald-400 block mt-0.5">
                                {linkedHabits.length} linked habit{linkedHabits.length === 1 ? '' : 's'}
                              </span>
                            )}
                          </div>

                          {!isCompleted ? (
                            <button
                              type="button"
                              onClick={() => setContributingGoal(goal)}
                              className="px-3.5 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-700 dark:hover:bg-emerald-600 rounded-lg shrink-0 cursor-pointer"
                            >
                              + Deposit
                            </button>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-400 shrink-0">
                              <Award className="w-4 h-4" />
                              Claimed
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
            showToast('Entry updated');
          } else {
            const res = await addTransaction(uid, profile, payload);
            showToast('Entry saved', `+${res.xpEarned} XP`);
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
            showToast('Habit updated');
          } else {
            await createHabit(uid, payload);
            showToast('Habit added');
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
          showToast('Savings jar created');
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
            showToast('Account updated');
          } else {
            await createInvestment(uid, payload);
            showToast('Account added', payload.accountName);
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
        uid={uid!}
        profile={profile}
        currentLanguage={language}
        currentTheme={theme}
        currentCountry={country}
        currentTimeoutMinutes={sessionTimeoutMinutes}
        hasPinConfigured={hasPin}
        onSavePin={async (newPin) => {
          if (!uid) return;
          await setUserPin(uid, newPin);
          setHasPin(true);
          showToast('Quick PIN saved', 'You can unlock this device with your PIN.');
        }}
        onClearPin={() => {
          if (!uid) return;
          clearUserPin(uid);
          setHasPin(false);
          showToast('Quick PIN removed');
        }}
        onLockNow={() => setPinUnlocked(false)}
        onUpdateTimeout={(mins) => {
          setSessionTimeoutState(mins);
          if (uid) setSessionTimeoutMinutes(uid, mins);
        }}
        onClose={() => setSettingsOpen(false)}
        onSave={async (payload) => {
          if (!uid) return;
          setLanguage(payload.language);
          setTheme(payload.theme);
          setCountry(payload.country);
          await updateUserSettings(uid, payload);
          showToast('Settings saved');
        }}
      />

      <MobileAppModal
        open={mobileAppModalOpen}
        onClose={() => setMobileAppModalOpen(false)}
        canPromptInstall={canPromptInstall}
        isInstalled={isInstalled}
        isIos={isIos}
        onInstallApp={async () => {
          const outcome = await promptInstall();
          if (outcome === 'accepted') {
            showToast('LedgerLoop installed', 'Launch from your home screen anytime.');
          }
        }}
        todayExpenseCount={todayExpenseCount}
        currentStreak={profile.currentStreak}
        monthSpentCents={monthStats.spentCents}
        currency={profile.currency}
        hasPin={hasPin}
        onQuickNavigate={(action) => {
          if (action === 'expense') {
            setActiveView('overview');
            setEditingTx(null);
            setTxModalOpen(true);
          } else {
            setActiveView(action);
          }
        }}
        onOpenSettings={() => setSettingsOpen(true)}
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
