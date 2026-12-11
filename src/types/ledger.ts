export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'INR' | 'CAD' | 'AUD' | 'JPY';
export type LanguageCode = 'en' | 'es' | 'fr' | 'hi' | 'de' | 'ja';
export type ThemeMode = 'light' | 'dark';
export type CountryCode = 'US' | 'IN' | 'UK' | 'CA' | 'AU' | 'DE' | 'JP' | 'SG' | 'OTHER';

export const CURRENCY_META: Record<CurrencyCode, { symbol: string; label: string; locale: string }> = {
  USD: { symbol: '$', label: 'US Dollar ($)', locale: 'en-US' },
  EUR: { symbol: '€', label: 'Euro (€)', locale: 'de-DE' },
  GBP: { symbol: '£', label: 'British Pound (£)', locale: 'en-GB' },
  INR: { symbol: '₹', label: 'Indian Rupee (₹)', locale: 'en-IN' },
  CAD: { symbol: 'CA$', label: 'Canadian Dollar (CA$)', locale: 'en-CA' },
  AUD: { symbol: 'A$', label: 'Australian Dollar (A$)', locale: 'en-AU' },
  JPY: { symbol: '¥', label: 'Japanese Yen (¥)', locale: 'ja-JP' },
};

export const LANGUAGE_META: Record<LanguageCode, { label: string; speechLocale: string }> = {
  en: { label: 'English', speechLocale: 'en-US' },
  es: { label: 'Español', speechLocale: 'es-ES' },
  fr: { label: 'Français', speechLocale: 'fr-FR' },
  hi: { label: 'हिन्दी', speechLocale: 'hi-IN' },
  de: { label: 'Deutsch', speechLocale: 'de-DE' },
  ja: { label: '日本語', speechLocale: 'ja-JP' },
};

export interface CountryInvestmentOption {
  type: string;
  taxBenefit: string;
  typicalUse: string;
}

export const COUNTRY_META: Record<
  CountryCode,
  {
    name: string;
    defaultCurrency: CurrencyCode;
    accounts: CountryInvestmentOption[];
  }
> = {
  US: {
    name: 'United States',
    defaultCurrency: 'USD',
    accounts: [
      { type: '401(k) / Employer Plan', taxBenefit: 'Pre-tax or Roth + employer match', typicalUse: 'Long-term retirement core' },
      { type: 'Roth IRA', taxBenefit: 'Tax-free growth & withdrawals', typicalUse: 'Individual retirement compounding' },
      { type: 'Traditional IRA', taxBenefit: 'Tax-deductible contributions', typicalUse: 'Tax-deferred retirement' },
      { type: 'HSA (Health Savings)', taxBenefit: 'Triple tax advantage', typicalUse: 'Medical & retirement reserve' },
      { type: '529 Education Plan', taxBenefit: 'Tax-free education growth', typicalUse: 'Tuition & learning savings' },
      { type: 'Taxable Brokerage', taxBenefit: 'Full liquidity & no age lock', typicalUse: 'Index ETFs, stocks & bonds' },
    ],
  },
  IN: {
    name: 'India',
    defaultCurrency: 'INR',
    accounts: [
      { type: 'PPF (Public Provident Fund)', taxBenefit: 'EEE tax-free status (Sec 80C)', typicalUse: 'Safe 15-year government backing' },
      { type: 'NPS (National Pension System)', taxBenefit: 'Extra 80CCD(1B) tax deduction', typicalUse: 'Low-cost retirement pension' },
      { type: 'ELSS Tax-Saver Mutual Fund', taxBenefit: '3-year lock-in + 80C deduction', typicalUse: 'Equity wealth building' },
      { type: 'SIP Mutual Funds', taxBenefit: 'Disciplined rupee-cost averaging', typicalUse: 'Goal-based index & flexi-cap funds' },
      { type: 'Demat / Equity Stocks', taxBenefit: 'Direct ownership & dividends', typicalUse: 'Direct shares & ETFs' },
      { type: 'Fixed Deposit / Sovereign Gold', taxBenefit: 'Predictable capital preservation', typicalUse: 'Near-term reserve & gold hedge' },
    ],
  },
  UK: {
    name: 'United Kingdom',
    defaultCurrency: 'GBP',
    accounts: [
      { type: 'Stocks & Shares ISA', taxBenefit: 'Tax-free gains & dividends (£20k/yr)', typicalUse: 'Flexible long-term ETFs' },
      { type: 'Lifetime ISA (LISA)', taxBenefit: '25% government bonus up to £1k/yr', typicalUse: 'First home or age-60 fund' },
      { type: 'Cash ISA', taxBenefit: 'Tax-free guaranteed interest', typicalUse: 'Emergency or short-term cash' },
      { type: 'SIPP (Personal Pension)', taxBenefit: 'Tax relief on contributions', typicalUse: 'Retirement portfolio' },
      { type: 'General Investment Account', taxBenefit: 'Unlimited contribution room', typicalUse: 'Overflow stocks & funds' },
    ],
  },
  CA: {
    name: 'Canada',
    defaultCurrency: 'CAD',
    accounts: [
      { type: 'TFSA (Tax-Free Savings)', taxBenefit: '100% tax-free growth & withdrawals', typicalUse: 'Flexible investing & emergency fund' },
      { type: 'RRSP (Retirement Savings)', taxBenefit: 'Tax-deductible contributions', typicalUse: 'Retirement tax optimization' },
      { type: 'FHSA (First Home Savings)', taxBenefit: 'Tax-deductible in, tax-free out', typicalUse: 'First home down payment' },
      { type: 'RESP (Education Savings)', taxBenefit: '20% CESG government grant', typicalUse: 'Education funding' },
      { type: 'Non-Registered Brokerage', taxBenefit: 'No contribution limits', typicalUse: 'General ETF & stock investing' },
    ],
  },
  AU: {
    name: 'Australia',
    defaultCurrency: 'AUD',
    accounts: [
      { type: 'Superannuation (Super)', taxBenefit: 'Concessional 15% tax rate', typicalUse: 'Retirement wealth engine' },
      { type: 'CHESS Brokerage Account', taxBenefit: 'Franking credit dividends', typicalUse: 'ASX & global ETFs' },
      { type: 'First Home Super Saver', taxBenefit: 'Concessional tax savings', typicalUse: 'First property deposit' },
      { type: 'High-Yield Savings / Term', taxBenefit: 'Government deposit guarantee', typicalUse: 'Liquid safety buffer' },
    ],
  },
  DE: {
    name: 'Germany',
    defaultCurrency: 'EUR',
    accounts: [
      { type: 'ETF Sparplan (Depot)', taxBenefit: 'Sparerpauschbetrag €1,000 allowance', typicalUse: 'Automated monthly MSCI/FTSE ETFs' },
      { type: 'Direkt-Depot / Brokerage', taxBenefit: 'Flexible equity & bond trading', typicalUse: 'Long-term portfolio' },
      { type: 'Tagesgeld / Festgeld', taxBenefit: 'EU €100k deposit protection', typicalUse: 'High-interest cash reserve' },
      { type: 'Rürup / Betriebliche Altersvorsorge', taxBenefit: 'Tax-deductible retirement premiums', typicalUse: 'Pension supplement' },
    ],
  },
  JP: {
    name: 'Japan',
    defaultCurrency: 'JPY',
    accounts: [
      { type: 'NISA (Tsumitate & Growth)', taxBenefit: 'Permanent tax-free investment gains', typicalUse: 'Core index funds & equities' },
      { type: 'iDeCo (Individual Pension)', taxBenefit: 'Full income-tax deduction', typicalUse: 'Long-term retirement savings' },
      { type: 'Tokutei Koza (Specific Account)', taxBenefit: 'Automatic withholding convenience', typicalUse: 'General stocks & ETFs' },
    ],
  },
  SG: {
    name: 'Singapore',
    defaultCurrency: 'USD',
    accounts: [
      { type: 'CPF Special / Retirement Top-Up', taxBenefit: 'Guaranteed yield + tax relief', typicalUse: 'Safe retirement compounding' },
      { type: 'SRS (Supplementary Retirement)', taxBenefit: 'Dollar-for-dollar tax relief', typicalUse: 'Tax-advantaged ETF/fund investing' },
      { type: 'CDP / Global Brokerage', taxBenefit: 'Zero capital gains tax', typicalUse: 'REITs, STI & global ETFs' },
      { type: 'Singapore Savings Bonds / T-Bills', taxBenefit: 'Sovereign-backed yield', typicalUse: 'Low-risk liquidity ladder' },
    ],
  },
  OTHER: {
    name: 'Other / Global',
    defaultCurrency: 'USD',
    accounts: [
      { type: 'Retirement / Pension Account', taxBenefit: 'Long-term tax-advantaged growth', typicalUse: 'Retirement core' },
      { type: 'Index Fund / ETF Portfolio', taxBenefit: 'Broad global diversification', typicalUse: 'Automated wealth building' },
      { type: 'Individual Brokerage Account', taxBenefit: 'Flexible deposits & withdrawals', typicalUse: 'Stocks, ETFs & bonds' },
      { type: 'Bonds & High-Yield Reserve', taxBenefit: 'Capital stability & interest', typicalUse: 'Medium-term goals' },
    ],
  },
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
export type HabitCategory = 'financial' | 'personal' | 'fitness';
export type GoalStatus = 'active' | 'completed';
export type NotificationKind = 'weekly_summary' | 'badge_unlocked' | 'milestone_reached' | 'streak_alert';
export type InvestmentRiskLevel = 'conservative' | 'balanced' | 'growth';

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
  INVESTMENT_NAME_MAX: 80,
  INVESTMENT_INSTITUTION_MAX: 80,
  INVESTMENT_TYPE_MAX: 80,
  MAX_AMOUNT_CENTS: 100_000_000,
  MAX_GOAL_CENTS: 1_000_000_000,
  MAX_INVESTMENT_CENTS: 10_000_000_000,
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
  country?: CountryCode;
  language?: LanguageCode;
  theme?: ThemeMode;
  tourCompleted?: boolean;
  dailyReminderEnabled?: boolean;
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
  category?: HabitCategory;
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

export interface InvestmentAccount {
  id: string;
  ownerId: string;
  country: CountryCode;
  accountType: string;
  accountName: string;
  institution: string;
  balanceCents: number;
  contributedCents: number;
  monthlyAutoCents: number;
  riskLevel: InvestmentRiskLevel;
  notes: string;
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
    title: 'First Expense Logged',
    description: 'Log your first expense or income entry to kick off your money tracker.',
    category: 'Consistency',
    tier: 'bronze',
    image: BADGE_MEDAL_IMAGES.streak,
    xpHint: 'Starter Step',
    evaluate: ({ transactions }) => ({
      unlocked: transactions.length >= 1,
      progress: Math.min(transactions.length, 1),
      target: 1,
    }),
  },
  {
    key: 'streak_3',
    title: '3-Day Spark',
    description: 'Check in and stay active for 3 days in a row.',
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
    title: 'Week Champion',
    description: 'Maintain an unbroken 7-day daily check-in streak.',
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
    title: 'Monthly Trailblazer',
    description: 'Reach a 30-day unbroken daily awareness streak.',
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
    title: 'Habit Builder',
    description: 'Complete 10 habits across financial, personal, or fitness routines.',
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
    title: 'Routine Pro',
    description: 'Complete 50 daily habits and build rock-solid momentum.',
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
    title: 'First Jar Deposit',
    description: 'Put your first savings toward any savings jar goal.',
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
    title: 'Goal Crusher',
    description: 'Reach 100% of a savings jar and claim your reward treat.',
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
    title: 'Smart Saver',
    description: 'Save $50+ cumulatively from completed habit sweeps.',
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
    title: 'Budget Keeper',
    description: 'Log 5+ expenses while keeping monthly spending under 85% of budget.',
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
    title: 'Rising Star',
    description: 'Earn 1,000 lifetime XP from check-ins, habits, and goals.',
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
    title: 'Wealth Mentor',
    description: 'Reach 5,000 lifetime XP across saving, habits, and investing.',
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
  'Fresh Starter',
  'Penny Planner',
  'Budget Buddy',
  'Streak Builder',
  'Habit Maker',
  'Smart Saver',
  'Goal Achiever',
  'Steady Investor',
  'Money Mentor',
  'Wealth Champion',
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
