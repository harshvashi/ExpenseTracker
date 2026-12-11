import { z } from 'zod';
import {
  CATEGORIES,
  VALIDATION_LIMITS,
  type CountryCode,
  type CurrencyCode,
  type HabitCategory,
  type HabitFrequency,
  type InvestmentRiskLevel,
  type LanguageCode,
  type ThemeMode,
  type TransactionCategory,
  type TransactionType,
} from '../types/ledger.ts';

const CURRENCY_CODES: [CurrencyCode, ...CurrencyCode[]] = [
  'USD',
  'EUR',
  'GBP',
  'INR',
  'CAD',
  'AUD',
  'JPY',
];

const COUNTRY_CODES: [CountryCode, ...CountryCode[]] = [
  'US',
  'IN',
  'UK',
  'CA',
  'AU',
  'DE',
  'JP',
  'SG',
  'OTHER',
];

const LANGUAGE_CODES: [LanguageCode, ...LanguageCode[]] = ['en', 'es', 'fr', 'hi', 'de', 'ja'];
const THEME_MODES: [ThemeMode, ...ThemeMode[]] = ['light', 'dark'];
const TRANSACTION_TYPES: [TransactionType, ...TransactionType[]] = ['expense', 'income'];
const HABIT_FREQUENCIES: [HabitFrequency, ...HabitFrequency[]] = ['daily', 'weekdays', 'weekly'];
const HABIT_CATEGORIES: [HabitCategory, ...HabitCategory[]] = ['financial', 'personal', 'fitness'];
const RISK_LEVELS: [InvestmentRiskLevel, ...InvestmentRiskLevel[]] = ['conservative', 'balanced', 'growth'];

/**
 * Strips HTML/script tags, null bytes, and control characters to prevent XSS
 * and payload corruption across stored text fields.
 */
export function sanitizePlainText(raw: string, maxLen: number): string {
  return raw
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<[^>]*>/g, '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

/**
 * Neutralizes CSV formula injection (=, +, -, @, tab, CR) and quotes safely per RFC 4180.
 */
export function escapeCsvCell(value: string | number): string {
  const str = String(value);
  const formulaSafe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${formulaSafe.replace(/"/g, '""')}"`;
}

export const TransactionInputSchema = z.object({
  type: z.enum(TRANSACTION_TYPES),
  amountCents: z
    .number()
    .int()
    .min(1, 'Amount must be greater than zero.')
    .max(VALIDATION_LIMITS.MAX_AMOUNT_CENTS, 'Amount exceeds maximum limit.'),
  category: z.enum(CATEGORIES as unknown as [TransactionCategory, ...TransactionCategory[]]),
  merchant: z
    .string()
    .transform((v) => sanitizePlainText(v, VALIDATION_LIMITS.MERCHANT_MAX))
    .pipe(z.string().min(1, 'Place or source is required.').max(VALIDATION_LIMITS.MERCHANT_MAX)),
  note: z
    .string()
    .transform((v) => sanitizePlainText(v, VALIDATION_LIMITS.NOTE_MAX))
    .pipe(z.string().max(VALIDATION_LIMITS.NOTE_MAX)),
  occurredOn: z.string().regex(VALIDATION_LIMITS.DATE_REGEX, 'Date must be YYYY-MM-DD.'),
  isEssential: z.boolean(),
});

export const HabitInputSchema = z.object({
  category: z.enum(HABIT_CATEGORIES).default('financial'),
  title: z
    .string()
    .transform((v) => sanitizePlainText(v, VALIDATION_LIMITS.HABIT_TITLE_MAX))
    .pipe(z.string().min(1, 'Habit name is required.').max(VALIDATION_LIMITS.HABIT_TITLE_MAX)),
  description: z
    .string()
    .transform((v) => sanitizePlainText(v, VALIDATION_LIMITS.HABIT_DESC_MAX))
    .pipe(z.string().max(VALIDATION_LIMITS.HABIT_DESC_MAX)),
  frequency: z.enum(HABIT_FREQUENCIES),
  xpReward: z
    .number()
    .int()
    .min(VALIDATION_LIMITS.MIN_XP_REWARD)
    .max(VALIDATION_LIMITS.MAX_XP_REWARD),
  estimatedSaveCents: z.number().int().min(0).max(10_000_000),
  linkedGoalId: z
    .string()
    .max(VALIDATION_LIMITS.ID_MAX_LEN)
    .regex(/^(|[a-zA-Z0-9_\-]+)$/, 'Invalid goal identifier.'),
  archived: z.boolean().optional(),
});

export const GoalInputSchema = z.object({
  title: z
    .string()
    .transform((v) => sanitizePlainText(v, VALIDATION_LIMITS.GOAL_TITLE_MAX))
    .pipe(z.string().min(1, 'Goal name is required.').max(VALIDATION_LIMITS.GOAL_TITLE_MAX)),
  targetCents: z
    .number()
    .int()
    .min(100, 'Target must be at least 1.00.')
    .max(VALIDATION_LIMITS.MAX_GOAL_CENTS),
  deadline: z.string().regex(/^(|[0-9]{4}-[0-9]{2}-[0-9]{2})$/, 'Invalid target date format.'),
  rewardTitle: z
    .string()
    .transform((v) => sanitizePlainText(v, VALIDATION_LIMITS.REWARD_TITLE_MAX))
    .pipe(z.string().min(1, 'Reward treat is required.').max(VALIDATION_LIMITS.REWARD_TITLE_MAX)),
  xpBonus: z
    .number()
    .int()
    .min(VALIDATION_LIMITS.MIN_GOAL_XP_BONUS)
    .max(VALIDATION_LIMITS.MAX_GOAL_XP_BONUS),
});

export const GoalContributionSchema = z.object({
  amountCents: z
    .number()
    .int()
    .min(1, 'Deposit must be greater than zero.')
    .max(VALIDATION_LIMITS.MAX_GOAL_CENTS),
});

export const InvestmentInputSchema = z.object({
  country: z.enum(COUNTRY_CODES),
  accountType: z
    .string()
    .transform((v) => sanitizePlainText(v, VALIDATION_LIMITS.INVESTMENT_TYPE_MAX))
    .pipe(z.string().min(1, 'Account type is required.').max(VALIDATION_LIMITS.INVESTMENT_TYPE_MAX)),
  accountName: z
    .string()
    .transform((v) => sanitizePlainText(v, VALIDATION_LIMITS.INVESTMENT_NAME_MAX))
    .pipe(z.string().min(1, 'Account nickname is required.').max(VALIDATION_LIMITS.INVESTMENT_NAME_MAX)),
  institution: z
    .string()
    .transform((v) => sanitizePlainText(v, VALIDATION_LIMITS.INVESTMENT_INSTITUTION_MAX))
    .pipe(z.string().max(VALIDATION_LIMITS.INVESTMENT_INSTITUTION_MAX)),
  balanceCents: z.number().int().min(0).max(VALIDATION_LIMITS.MAX_INVESTMENT_CENTS),
  contributedCents: z.number().int().min(0).max(VALIDATION_LIMITS.MAX_INVESTMENT_CENTS),
  monthlyAutoCents: z.number().int().min(0).max(VALIDATION_LIMITS.MAX_AMOUNT_CENTS),
  riskLevel: z.enum(RISK_LEVELS),
  notes: z
    .string()
    .transform((v) => sanitizePlainText(v, VALIDATION_LIMITS.NOTE_MAX))
    .pipe(z.string().max(VALIDATION_LIMITS.NOTE_MAX)),
});

export const InvestmentContributionSchema = z.object({
  amountCents: z
    .number()
    .int()
    .min(1, 'Contribution must be greater than zero.')
    .max(VALIDATION_LIMITS.MAX_AMOUNT_CENTS),
});

export const SettingsInputSchema = z.object({
  displayName: z
    .string()
    .transform((v) => sanitizePlainText(v, VALIDATION_LIMITS.DISPLAY_NAME_MAX))
    .pipe(z.string().min(1, 'Your name is required.').max(VALIDATION_LIMITS.DISPLAY_NAME_MAX)),
  currency: z.enum(CURRENCY_CODES),
  monthlyBudgetCents: z.number().int().min(0).max(VALIDATION_LIMITS.MAX_AMOUNT_CENTS),
  country: z.enum(COUNTRY_CODES).optional(),
  language: z.enum(LANGUAGE_CODES).optional(),
  theme: z.enum(THEME_MODES).optional(),
  dailyReminderEnabled: z.boolean().optional(),
});

export const WeeklyCoachingRequestSchema = z.object({
  currency: z.enum(CURRENCY_CODES),
  spentCents: z.number().int().min(0).max(VALIDATION_LIMITS.MAX_GOAL_CENTS),
  savedCents: z.number().int().min(0).max(VALIDATION_LIMITS.MAX_GOAL_CENTS),
  habitsCount: z.number().int().min(0).max(1000),
  budgetPct: z.number().int().min(0).max(1000),
  currentStreak: z.number().int().min(0).max(10000),
  topCategories: z
    .array(
      z.object({
        category: z.enum(CATEGORIES as unknown as [TransactionCategory, ...TransactionCategory[]]),
        amountCents: z.number().int().min(0).max(VALIDATION_LIMITS.MAX_GOAL_CENTS),
      }),
    )
    .max(5),
  focusNote: z
    .string()
    .transform((v) => sanitizePlainText(v, 160))
    .pipe(z.string().max(160))
    .optional()
    .default(''),
});

export type WeeklyCoachingRequest = z.infer<typeof WeeklyCoachingRequestSchema>;

export const EmailSignInSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Enter a valid email address.')
    .max(160, 'Email is too long.'),
  password: z
    .string()
    .min(6, 'Password must be at least 6 characters.')
    .max(128, 'Password must be 128 characters or fewer.'),
});

export const EmailSignUpSchema = z.object({
  displayName: z
    .string()
    .transform((v) => sanitizePlainText(v, VALIDATION_LIMITS.DISPLAY_NAME_MAX))
    .pipe(z.string().min(1, 'Your name is required.').max(VALIDATION_LIMITS.DISPLAY_NAME_MAX)),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Enter a valid email address.')
    .max(160, 'Email is too long.'),
  password: z
    .string()
    .min(8, 'Use at least 8 characters for your password.')
    .max(128, 'Password must be 128 characters or fewer.')
    .regex(/[A-Za-z]/, 'Include at least one letter in your password.')
    .regex(/[0-9]/, 'Include at least one number in your password.'),
});

export const PinCodeSchema = z
  .string()
  .trim()
  .regex(/^\d{4,6}$/, 'PIN must be 4 to 6 numeric digits.');

export const SESSION_TIMEOUT_OPTIONS = [5, 15, 30, 60] as const;
export type SessionTimeoutMinutes = (typeof SESSION_TIMEOUT_OPTIONS)[number];

