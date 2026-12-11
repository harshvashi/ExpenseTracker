export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'INR' | 'CAD' | 'AUD' | 'JPY';

export const CURRENCY_META: Record<CurrencyCode, { symbol: string; label: string; locale: string }> = {
  USD: { symbol: '$', label: 'US Dollar ($)', locale: 'en-US' },
  EUR: { symbol: '€', label: 'Euro (€)', locale: 'de-DE' },
  GBP: { symbol: '£', label: 'British Pound (£)', locale: 'en-GB' },
  INR: { symbol: '₹', label: 'Indian Rupee (₹)', locale: 'en-IN' },
  CAD: { symbol: 'CA$', label: 'Canadian Dollar (CA$)', locale: 'en-CA' },
  AUD: { symbol: 'A$', label: 'Australian Dollar (A$)', locale: 'en-AU' },
  JPY: { symbol: '¥', label: 'Japanese Yen (¥)', locale: 'ja-JP' },
};

export const CATEGORIES = [
  'Food & Dining',
  'Housing',
  'Transport',
  'Utilities',
  'Shopping',
  'Health',
  'Entertainment',
  'Salary',
  'Freelance',
  'Savings',
  'Other',
] as const;

export type TransactionCategory = (typeof CATEGORIES)[number];
export type TransactionType = 'expense' | 'income';
export type HabitFrequency = 'daily' | 'weekdays' | 'weekly';
export type GoalStatus = 'active' | 'completed';
export type NotificationKind = 'weekly_summary' | 'badge_unlocked' | 'milestone_reached' | 'streak_alert';

// Validation constants synchronized verbatim with firebase-blueprint.json & firestore.rules
export const VALIDATION_LIMITS = {
  ID_MAX_LEN: 128,
  ID_REGEX: /^[a-zA-Z0-9_\-]+$/,
  DATE_REGEX: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
  DISPLAY_NAME_MAX: 80,
  MERCHANT_MAX: 80,
  NOTE_MAX: 240,
  HABIT_TITLE_MAX: 80,
  HABIT_DESC_MAX: 200,
  GOAL_TITLE_MAX: 80,
  REWARD_TITLE_MAX: 80,
  MAX_AMOUNT_CENTS: 100_000_000,
  MAX_GOAL_CENTS: 1_000_000_000,
  MIN_XP_REWARD: 5,
  MAX_XP_REWARD: 500,
  MIN_GOAL_XP_BONUS: 25,
  MAX_GOAL_XP_BONUS: 2000,
} as const;

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  currency: CurrencyCode;
  monthlyBudgetCents: number;
  xp: number;
  level: number;
  currentStreak: number;
  longestStreak: number;
  streakFreezes: number;
  lastCheckinDate: string;
  totalHabitsCompleted: number;
  totalHabitSavedCents: number;
  demoSeeded: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Transaction {
  id: string;
  ownerId: string;
  type: TransactionType;
  amountCents: number;
  category: TransactionCategory;
  merchant: string;
  note: string;
  occurredOn: string;
  isEssential: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Habit {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  frequency: HabitFrequency;
  xpReward: number;
  estimatedSaveCents: number;
  linkedGoalId: string;
  currentStreak: number;
  bestStreak: number;
  lastCompletedOn: string;
  totalCompletions: number;
  archived: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface HabitLog {
  id: string;
  ownerId: string;
  habitId: string;
  habitTitle: string;
  completedOn: string;
  xpEarned: number;
  savedCents: number;
  createdAt?: unknown;
}

export interface SavingsGoal {
  id: string;
  ownerId: string;
  title: string;
  targetCents: number;
  currentCents: number;
  deadline: string;
  rewardTitle: string;
  xpBonus: number;
  status: GoalStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UnlockedBadge {
  id: string;
  ownerId: string;
  badgeKey: string;
  title: string;
  unlockedAt?: unknown;
}

export interface AppNotification {
  id: string;
  ownerId: string;
  kind: NotificationKind;
  title: string;
  body: string;
  weekKey: string;
  spentCents: number;
  savedCents: number;
  habitsCount: number;
  budgetPct: number;
  isRead: boolean;
  createdAt?: unknown;
}

export interface BadgeDefinition {
  key: string;
  title: string;
  description: string;
  category: 'Consistency' | 'Savings' | 'Mastery';
  tier: 'bronze' | 'emerald' | 'obsidian';
  image: string;
  xpHint: string;
  evaluate: (ctx: BadgeEvaluationContext) => { unlocked: boolean; progress: number; target: number };
}

export interface BadgeEvaluationContext {
  profile: UserProfile;
  transactions: Transaction[];
  habits: Habit[];
  habitLogs: HabitLog[];
  goals: SavingsGoal[];
}

export const BADGE_MEDAL_IMAGES = {
  streak: '/src/assets/images/badge_streak_medal_1797002353773.jpg',
  vault: '/src/assets/images/badge_vault_medal_1797002353889.jpg',
  crown: '/src/assets/images/badge_crown_medal_1797002354360.jpg',
} as const;

export const BADGE_CATALOG: BadgeDefinition[] = [
  {
    key: 'first_step',
    title: 'First Ledger Entry',
    description: 'Log your first expense or income transaction to open your ledger.',
    category: 'Consistency',
    tier: 'bronze',
    image: BADGE_MEDAL_IMAGES.streak,
    xpHint: 'Starter Milestone',
    evaluate: ({ transactions }) => ({
      unlocked: transactions.length >= 1,
      progress: Math.min(transactions.length, 1),
      target: 1,
    }),
  },
  {
    key: 'streak_3',
    title: '3-Day Spark',
    description: 'Check in and stay active for 3 consecutive days.',
    category: 'Consistency',
    tier: 'bronze',
    image: BADGE_MEDAL_IMAGES.streak,
    xpHint: '3-Day Streak',
    evaluate: ({ profile }) => ({
      unlocked: profile.longestStreak >= 3 || profile.currentStreak >= 3,
      progress: Math.min(Math.max(profile.longestStreak, profile.currentStreak), 3),
      target: 3,
    }),
  },
  {
    key: 'streak_7',
    title: 'Week Warrior',
    description: 'Maintain an unbroken 7-day financial check-in streak.',
    category: 'Consistency',
    tier: 'emerald',
    image: BADGE_MEDAL_IMAGES.streak,
    xpHint: '7-Day Streak',
    evaluate: ({ profile }) => ({
      unlocked: profile.longestStreak >= 7 || profile.currentStreak >= 7,
      progress: Math.min(Math.max(profile.longestStreak, profile.currentStreak), 7),
      target: 7,
    }),
  },
  {
    key: 'streak_30',
    title: 'Iron Discipline',
    description: 'Achieve a 30-day unbroken financial awareness streak.',
    category: 'Consistency',
    tier: 'obsidian',
    image: BADGE_MEDAL_IMAGES.crown,
    xpHint: '30-Day Streak',
    evaluate: ({ profile }) => ({
      unlocked: profile.longestStreak >= 30 || profile.currentStreak >= 30,
      progress: Math.min(Math.max(profile.longestStreak, profile.currentStreak), 30),
      target: 30,
    }),
  },
  {
    key: 'habit_architect',
    title: 'Habit Architect',
    description: 'Complete 10 daily financial habits across your tracker.',
    category: 'Consistency',
    tier: 'bronze',
    image: BADGE_MEDAL_IMAGES.streak,
    xpHint: '10 Habits Done',
    evaluate: ({ profile, habitLogs }) => {
      const count = Math.max(profile.totalHabitsCompleted, habitLogs.length);
      return { unlocked: count >= 10, progress: Math.min(count, 10), target: 10 };
    },
  },
  {
    key: 'habit_master',
    title: 'Routine Master',
    description: 'Complete 50 daily financial habits and build lasting wealth cues.',
    category: 'Mastery',
    tier: 'obsidian',
    image: BADGE_MEDAL_IMAGES.crown,
    xpHint: '50 Habits Done',
    evaluate: ({ profile, habitLogs }) => {
      const count = Math.max(profile.totalHabitsCompleted, habitLogs.length);
      return { unlocked: count >= 50, progress: Math.min(count, 50), target: 50 };
    },
  },
  {
    key: 'goal_starter',
    title: 'Vault Opener',
    description: 'Fund at least one savings goal milestone with real progress.',
    category: 'Savings',
    tier: 'emerald',
    image: BADGE_MEDAL_IMAGES.vault,
    xpHint: 'First Deposit',
    evaluate: ({ goals }) => {
      const funded = goals.filter((g) => g.currentCents > 0).length;
      return { unlocked: funded >= 1, progress: Math.min(funded, 1), target: 1 };
    },
  },
  {
    key: 'goal_crusher',
    title: 'Milestone Crusher',
    description: 'Reach 100% of a savings goal and claim its gamified reward.',
    category: 'Savings',
    tier: 'emerald',
    image: BADGE_MEDAL_IMAGES.vault,
    xpHint: '1 Goal Completed',
    evaluate: ({ goals }) => {
      const completed = goals.filter((g) => g.status === 'completed' || g.currentCents >= g.targetCents).length;
      return { unlocked: completed >= 1, progress: Math.min(completed, 1), target: 1 };
    },
  },
  {
    key: 'no_spend_hero',
    title: 'Sweep Strategist',
    description: 'Save at least $50 cumulatively through automated habit sweeps.',
    category: 'Savings',
    tier: 'emerald',
    image: BADGE_MEDAL_IMAGES.vault,
    xpHint: '$50 Habit Sweeps',
    evaluate: ({ profile }) => {
      const savedDollars = Math.floor(profile.totalHabitSavedCents / 100);
      return { unlocked: savedDollars >= 50, progress: Math.min(savedDollars, 50), target: 50 };
    },
  },
  {
    key: 'budget_guardian',
    title: 'Budget Guardian',
    description: 'Log 5+ expenses while keeping current month spending under 85% of budget.',
    category: 'Savings',
    tier: 'emerald',
    image: BADGE_MEDAL_IMAGES.vault,
    xpHint: 'Under 85% Pace',
    evaluate: ({ profile, transactions }) => {
      const monthPrefix = new Date().toISOString().slice(0, 7);
      const monthExpenses = transactions.filter((t) => t.type === 'expense' && t.occurredOn.startsWith(monthPrefix));
      const spent = monthExpenses.reduce((sum, t) => sum + t.amountCents, 0);
      const under85 = profile.monthlyBudgetCents > 0 && spent <= profile.monthlyBudgetCents * 0.85;
      const unlocked = monthExpenses.length >= 5 && under85;
      return {
        unlocked,
        progress: Math.min(monthExpenses.length, 5),
        target: 5,
      };
    },
  },
  {
    key: 'xp_1000',
    title: 'Millennium Saver',
    description: 'Earn 1,000 lifetime XP from consistent check-ins, habits, and milestones.',
    category: 'Mastery',
    tier: 'emerald',
    image: BADGE_MEDAL_IMAGES.crown,
    xpHint: '1,000 Total XP',
    evaluate: ({ profile }) => ({
      unlocked: profile.xp >= 1000,
      progress: Math.min(profile.xp, 1000),
      target: 1000,
    }),
  },
  {
    key: 'xp_5000',
    title: 'Financial Sovereign',
    description: 'Reach 5,000 lifetime XP and join the highest discipline tier.',
    category: 'Mastery',
    tier: 'obsidian',
    image: BADGE_MEDAL_IMAGES.crown,
    xpHint: '5,000 Total XP',
    evaluate: ({ profile }) => ({
      unlocked: profile.xp >= 5000,
      progress: Math.min(profile.xp, 5000),
      target: 5000,
    }),
  },
];

export const RANK_TITLES = [
  'Apprentice Saver',
  'Ledger Initiator',
  'Budget Tactician',
  'Streak Keeper',
  'Habit Architect',
  'Capital Builder',
  'Vault Strategist',
  'Compound Master',
  'Wealth Steward',
  'Financial Sovereign',
];

export function computeLevelFromXp(xp: number): number {
  return Math.max(1, Math.floor(Math.sqrt(Math.max(0, xp) / 100)) + 1);
}

export function getLevelProgress(xp: number) {
  const safeXp = Math.max(0, xp);
  const level = computeLevelFromXp(safeXp);
  const currentFloorXp = (level - 1) * (level - 1) * 100;
  const nextLevelXp = level * level * 100;
  const span = Math.max(100, nextLevelXp - currentFloorXp);
  const pct = Math.min(100, Math.max(0, Math.round(((safeXp - currentFloorXp) / span) * 100)));
  const rankTitle = RANK_TITLES[Math.min(level - 1, RANK_TITLES.length - 1)];
  return {
    level,
    rankTitle,
    currentFloorXp,
    nextLevelXp,
    xpIntoLevel: safeXp - currentFloorXp,
    xpNeeded: nextLevelXp - safeXp,
    pct,
  };
}

export function formatMoney(cents: number, currency: CurrencyCode = 'USD', compact = false): string {
  const meta = CURRENCY_META[currency] || CURRENCY_META.USD;
  const amount = cents / 100;
  try {
    return new Intl.NumberFormat(meta.locale, {
      style: 'currency',
      currency,
      minimumFractionDigits: currency === 'JPY' || (compact && Math.abs(amount) >= 100 && cents % 100 === 0) ? 0 : 2,
      maximumFractionDigits: currency === 'JPY' ? 0 : 2,
    }).format(amount);
  } catch {
    return `${meta.symbol}${amount.toFixed(2)}`;
  }
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getIsoDateOffset(daysDelta: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysDelta);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getIsoWeekKey(date = new Date()): string {
  const tmp = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = tmp.getUTCDay() || 7;
  tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((tmp.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${tmp.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}
