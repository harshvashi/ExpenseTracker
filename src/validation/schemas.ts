import { z } from 'zod';
import {
  CATEGORIES,
  VALIDATION_LIMITS,
  type CurrencyCode,
  type HabitFrequency,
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

const TRANSACTION_TYPES: [TransactionType, ...TransactionType[]] = ['expense', 'income'];
const HABIT_FREQUENCIES: [HabitFrequency, ...HabitFrequency[]] = ['daily', 'weekdays', 'weekly'];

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
    .pipe(z.string().min(1, 'Merchant or source is required.').max(VALIDATION_LIMITS.MERCHANT_MAX)),
  note: z
    .string()
    .transform((v) => sanitizePlainText(v, VALIDATION_LIMITS.NOTE_MAX))
    .pipe(z.string().max(VALIDATION_LIMITS.NOTE_MAX)),
  occurredOn: z.string().regex(VALIDATION_LIMITS.DATE_REGEX, 'Date must be YYYY-MM-DD.'),
  isEssential: z.boolean(),
});

export const HabitInputSchema = z.object({
  title: z
    .string()
    .transform((v) => sanitizePlainText(v, VALIDATION_LIMITS.HABIT_TITLE_MAX))
    .pipe(z.string().min(1, 'Habit title is required.').max(VALIDATION_LIMITS.HABIT_TITLE_MAX)),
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
    .pipe(z.string().min(1, 'Milestone title is required.').max(VALIDATION_LIMITS.GOAL_TITLE_MAX)),
  targetCents: z
    .number()
    .int()
    .min(100, 'Target must be at least 1.00.')
    .max(VALIDATION_LIMITS.MAX_GOAL_CENTS),
  deadline: z.string().regex(/^(|[0-9]{4}-[0-9]{2}-[0-9]{2})$/, 'Invalid deadline format.'),
  rewardTitle: z
    .string()
    .transform((v) => sanitizePlainText(v, VALIDATION_LIMITS.REWARD_TITLE_MAX))
    .pipe(z.string().min(1, 'Milestone reward is required.').max(VALIDATION_LIMITS.REWARD_TITLE_MAX)),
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

export const SettingsInputSchema = z.object({
  displayName: z
    .string()
    .transform((v) => sanitizePlainText(v, VALIDATION_LIMITS.DISPLAY_NAME_MAX))
    .pipe(z.string().min(1, 'Display name is required.').max(VALIDATION_LIMITS.DISPLAY_NAME_MAX)),
  currency: z.enum(CURRENCY_CODES),
  monthlyBudgetCents: z.number().int().min(0).max(VALIDATION_LIMITS.MAX_AMOUNT_CENTS),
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
