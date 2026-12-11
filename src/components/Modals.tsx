import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import {
  CATEGORIES,
  COUNTRY_META,
  CURRENCY_META,
  getTodayIsoDate,
  LANGUAGE_META,
  VALIDATION_LIMITS,
  type CountryCode,
  type CurrencyCode,
  type Habit,
  type HabitCategory,
  type HabitFrequency,
  type InvestmentAccount,
  type InvestmentRiskLevel,
  type LanguageCode,
  type SavingsGoal,
  type ThemeMode,
  type Transaction,
  type TransactionCategory,
  type TransactionType,
  type UserProfile,
} from '../types/ledger';
import {
  GoalContributionSchema,
  GoalInputSchema,
  HabitInputSchema,
  InvestmentContributionSchema,
  InvestmentInputSchema,
  PinCodeSchema,
  SESSION_TIMEOUT_OPTIONS,
  SettingsInputSchema,
  TransactionInputSchema,
  type SessionTimeoutMinutes,
} from '../validation/schemas';

const INPUT_CLS =
  'w-full px-3 py-2 text-sm bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-100 border border-stone-200 dark:border-zinc-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700/25 focus:border-emerald-700';

const LABEL_CLS = 'block text-xs font-medium text-stone-700 dark:text-zinc-300 mb-1';

interface TransactionModalProps {
  open: boolean;
  editing: Transaction | null;
  currency: CurrencyCode;
  onClose: () => void;
  onSave: (payload: {
    type: TransactionType;
    amountCents: number;
    category: TransactionCategory;
    merchant: string;
    note: string;
    occurredOn: string;
    isEssential: boolean;
  }) => Promise<void>;
}

const EXPENSE_PRESETS: Array<{ label: string; merchant: string; category: TransactionCategory; amount: string; essential: boolean }> = [
  { label: 'Coffee', merchant: 'Morning Coffee', category: 'Food & Dining', amount: '4.50', essential: false },
  { label: 'Lunch', merchant: 'Lunch Spot', category: 'Food & Dining', amount: '13.50', essential: true },
  { label: 'Groceries', merchant: 'Local Market', category: 'Food & Dining', amount: '42.00', essential: true },
  { label: 'Transit', merchant: 'City Transit', category: 'Transport', amount: '3.50', essential: true },
];

export function TransactionModal({
  open,
  editing,
  currency,
  onClose,
  onSave,
}: TransactionModalProps) {
  const [type, setType] = useState<TransactionType>(editing?.type || 'expense');
  const [amountStr, setAmountStr] = useState(
    editing ? (editing.amountCents / 100).toFixed(currency === 'JPY' ? 0 : 2) : '',
  );
  const [category, setCategory] = useState<TransactionCategory>(editing?.category || 'Food & Dining');
  const [merchant, setMerchant] = useState(editing?.merchant || '');
  const [note, setNote] = useState(editing?.note || '');
  const [occurredOn, setOccurredOn] = useState(editing?.occurredOn || getTodayIsoDate());
  const [isEssential, setIsEssential] = useState(editing ? editing.isEssential : true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const parsedNum = Number.parseFloat(amountStr);
    const amountCents = Number.isFinite(parsedNum) ? Math.round(parsedNum * 100) : 0;

    const validated = TransactionInputSchema.safeParse({
      type,
      amountCents,
      category,
      merchant,
      note,
      occurredOn,
      isEssential,
    });

    if (!validated.success) {
      setError(validated.error.issues[0]?.message || 'Please check the fields and try again.');
      return;
    }

    setSaving(true);
    try {
      await onSave(validated.data);
      onClose();
    } catch {
      setError('Unable to save entry right now. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/45 dark:bg-zinc-950/70 backdrop-blur-[1px]">
      <div className="w-full max-w-md bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-stone-200 dark:border-zinc-800 flex items-center justify-between">
          <div>
            <h2 className="text-base font-display font-semibold text-stone-900 dark:text-zinc-100">
              {editing ? 'Edit Spending Entry' : 'Add Expense or Income'}
            </h2>
            {!editing && (
              <p className="text-xs text-emerald-700 dark:text-emerald-400 mt-0.5">
                +15 XP · Counts toward your 3x daily check-in goal
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-stone-500 hover:text-stone-900 dark:text-zinc-400 dark:hover:text-stone-100 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-1 p-1 bg-stone-100 dark:bg-zinc-800 rounded-lg">
            <button
              type="button"
              onClick={() => {
                setType('expense');
                if (category === 'Salary' || category === 'Freelance') setCategory('Food & Dining');
              }}
              className={`py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                type === 'expense'
                  ? 'bg-white dark:bg-zinc-900 text-stone-900 dark:text-zinc-100 shadow-xs'
                  : 'text-stone-600 dark:text-zinc-400'
              }`}
            >
              Expense
            </button>
            <button
              type="button"
              onClick={() => {
                setType('income');
                if (category === 'Food & Dining') setCategory('Salary');
              }}
              className={`py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                type === 'income'
                  ? 'bg-white dark:bg-zinc-900 text-emerald-800 dark:text-emerald-400 shadow-xs'
                  : 'text-stone-600 dark:text-zinc-400'
              }`}
            >
              Income
            </button>
          </div>

          {!editing && type === 'expense' && (
            <div className="space-y-1.5">
              <span className="text-[11px] font-medium text-stone-500 dark:text-zinc-400 block">
                Quick fill
              </span>
              <div className="grid grid-cols-4 gap-2">
                {EXPENSE_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setMerchant(preset.merchant);
                      setCategory(preset.category);
                      setAmountStr(preset.amount);
                      setIsEssential(preset.essential);
                    }}
                    className="py-1.5 px-2 text-xs font-medium border border-stone-200 dark:border-zinc-700 rounded-lg bg-stone-50 dark:bg-zinc-800 text-stone-700 dark:text-zinc-200 hover:border-emerald-500 cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={LABEL_CLS}>
                Amount ({CURRENCY_META[currency].symbol})
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                placeholder="24.50"
                className={`${INPUT_CLS} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Date</label>
              <input
                type="date"
                required
                value={occurredOn}
                onChange={(e) => setOccurredOn(e.target.value)}
                className={`${INPUT_CLS} font-mono tabular-nums`}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={LABEL_CLS}>
                {type === 'expense' ? 'Where did you spend?' : 'Income source'}
              </label>
              <input
                type="text"
                required
                maxLength={VALIDATION_LIMITS.MERCHANT_MAX}
                value={merchant}
                onChange={(e) => setMerchant(e.target.value)}
                placeholder={type === 'expense' ? 'Trader Joe’s' : 'Paycheck'}
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as TransactionCategory)}
                className={INPUT_CLS}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className={LABEL_CLS}>Note (optional)</label>
            <input
              type="text"
              maxLength={VALIDATION_LIMITS.NOTE_MAX}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Groceries, coffee, or quick thought"
              className={INPUT_CLS}
            />
          </div>

          {type === 'expense' && (
            <label className="flex items-center gap-2.5 text-xs text-stone-700 dark:text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={isEssential}
                onChange={(e) => setIsEssential(e.target.checked)}
                className="rounded border-stone-300 dark:border-zinc-600 text-emerald-700 focus:ring-emerald-600"
              />
              Everyday essential (rent, groceries, bills, transit, health)
            </label>
          )}

          {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-stone-600 dark:text-zinc-300 hover:text-stone-900 dark:hover:text-white rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-xs font-semibold text-white bg-stone-900 dark:bg-emerald-700 hover:bg-stone-800 dark:hover:bg-emerald-600 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Save Entry'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface HabitModalProps {
  open: boolean;
  editing: Habit | null;
  goals: SavingsGoal[];
  currency: CurrencyCode;
  onClose: () => void;
  onSave: (payload: {
    category: HabitCategory;
    title: string;
    description: string;
    frequency: HabitFrequency;
    xpReward: number;
    estimatedSaveCents: number;
    linkedGoalId: string;
  }) => Promise<void>;
}

const HABIT_IDEA_CHIPS: Record<HabitCategory, Array<{ title: string; desc: string; save: string; xp: number }>> = {
  financial: [
    { title: 'Brew Coffee at Home', desc: 'Skip cafe purchase and sweep savings', save: '5.50', xp: 30 },
    { title: 'Evening Expense Check-In', desc: 'Review receipts before bed', save: '0.00', xp: 25 },
  ],
  personal: [
    { title: 'Read 20 Pages Daily', desc: 'Build calm focus without screen time', save: '0.00', xp: 25 },
    { title: 'Plan Tomorrow in 10 Mins', desc: 'Write top 3 priorities before sleep', save: '0.00', xp: 20 },
  ],
  fitness: [
    { title: '30-Min Walk or Workout', desc: 'Move your body consistently every day', save: '0.00', xp: 35 },
    { title: 'Drink 2.5L Water & Stretch', desc: 'Daily hydration and mobility routine', save: '0.00', xp: 25 },
  ],
};

export function HabitModal({
  open,
  editing,
  goals,
  currency,
  onClose,
  onSave,
}: HabitModalProps) {
  const [category, setCategory] = useState<HabitCategory>(editing?.category || 'financial');
  const [title, setTitle] = useState(editing?.title || '');
  const [description, setDescription] = useState(editing?.description || '');
  const [frequency, setFrequency] = useState<HabitFrequency>(editing?.frequency || 'daily');
  const [xpReward, setXpReward] = useState(editing?.xpReward || 25);
  const [saveStr, setSaveStr] = useState(editing ? (editing.estimatedSaveCents / 100).toFixed(2) : '5.00');
  const [linkedGoalId, setLinkedGoalId] = useState(editing?.linkedGoalId || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const activeGoals = goals.filter((g) => g.status === 'active');

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const parsedSave = Number.parseFloat(saveStr || '0');
    const estimatedSaveCents = Number.isFinite(parsedSave) && parsedSave >= 0 ? Math.round(parsedSave * 100) : 0;

    const validated = HabitInputSchema.safeParse({
      category,
      title,
      description,
      frequency,
      xpReward: Math.round(Number(xpReward) || 0),
      estimatedSaveCents,
      linkedGoalId,
    });

    if (!validated.success) {
      setError(validated.error.issues[0]?.message || 'Please check the habit fields.');
      return;
    }

    setSaving(true);
    try {
      await onSave(validated.data);
      onClose();
    } catch {
      setError('Unable to save habit right now. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/45 dark:bg-zinc-950/70 backdrop-blur-[1px]">
      <div className="w-full max-w-md bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-stone-200 dark:border-zinc-800 flex items-center justify-between">
          <h2 className="text-base font-display font-semibold text-stone-900 dark:text-zinc-100">
            {editing ? 'Edit Habit' : 'Create a Daily Habit'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-stone-500 hover:text-stone-900 dark:text-zinc-400 dark:hover:text-stone-100 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Habit Pillar Selector */}
          <div>
            <label className={LABEL_CLS}>Habit Type</label>
            <div className="grid grid-cols-3 gap-1 p-1 bg-stone-100 dark:bg-zinc-800 rounded-lg">
              {(
                [
                  { id: 'financial', label: 'Money' },
                  { id: 'personal', label: 'Personal' },
                  { id: 'fitness', label: 'Fitness' },
                ] as const
              ).map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setCategory(cat.id);
                    if (!editing && cat.id !== 'financial') {
                      setSaveStr('0.00');
                    }
                  }}
                  className={`py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    category === cat.id
                      ? 'bg-white dark:bg-zinc-900 text-stone-900 dark:text-zinc-100 shadow-xs'
                      : 'text-stone-600 dark:text-zinc-400'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          {!editing && (
            <div className="space-y-1.5">
              <span className="text-[11px] font-medium text-stone-500 dark:text-zinc-400 block">
                Quick ideas
              </span>
              <div className="grid grid-cols-2 gap-2">
                {HABIT_IDEA_CHIPS[category].map((idea) => (
                  <button
                    key={idea.title}
                    type="button"
                    onClick={() => {
                      setTitle(idea.title);
                      setDescription(idea.desc);
                      setSaveStr(idea.save);
                      setXpReward(idea.xp);
                    }}
                    className="text-left p-2 text-xs font-medium border border-stone-200 dark:border-zinc-700 rounded-lg bg-stone-50 dark:bg-zinc-800 text-stone-700 dark:text-zinc-200 hover:border-emerald-500 cursor-pointer truncate"
                  >
                    + {idea.title}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <label className={LABEL_CLS}>Habit Name</label>
            <input
              type="text"
              required
              maxLength={VALIDATION_LIMITS.HABIT_TITLE_MAX}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                category === 'fitness'
                  ? '30-Minute Morning Run'
                  : category === 'personal'
                    ? 'Read 20 Pages Before Bed'
                    : 'Pack Lunch Instead of Delivery'
              }
              className={INPUT_CLS}
            />
          </div>

          <div>
            <label className={LABEL_CLS}>Why It Matters (optional)</label>
            <input
              type="text"
              maxLength={VALIDATION_LIMITS.HABIT_DESC_MAX}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Builds daily energy and focus"
              className={INPUT_CLS}
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className={LABEL_CLS}>Schedule</label>
              <select
                value={frequency}
                onChange={(e) => setFrequency(e.target.value as HabitFrequency)}
                className={INPUT_CLS}
              >
                <option value="daily">Daily</option>
                <option value="weekdays">Weekdays</option>
                <option value="weekly">Weekly</option>
              </select>
            </div>
            <div>
              <label className={LABEL_CLS}>
                Saved ({CURRENCY_META[currency].symbol})
              </label>
              <input
                type="number"
                step="0.50"
                min="0"
                value={saveStr}
                onChange={(e) => setSaveStr(e.target.value)}
                className={`${INPUT_CLS} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>XP Bonus</label>
              <input
                type="number"
                min={5}
                max={200}
                value={xpReward}
                onChange={(e) => setXpReward(Number(e.target.value))}
                className={`${INPUT_CLS} font-mono tabular-nums`}
              />
            </div>
          </div>

          <div>
            <label className={LABEL_CLS}>
              Send Savings to a Savings Jar (optional)
            </label>
            <select
              value={linkedGoalId}
              onChange={(e) => setLinkedGoalId(e.target.value)}
              className={INPUT_CLS}
            >
              <option value="">None (track XP &amp; streak only)</option>
              {activeGoals.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title}
                </option>
              ))}
            </select>
          </div>

          {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-stone-600 dark:text-zinc-300 hover:text-stone-900 dark:hover:text-white rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Saving...' : editing ? 'Save Habit' : 'Create Habit'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface GoalModalProps {
  open: boolean;
  currency: CurrencyCode;
  onClose: () => void;
  onSave: (payload: {
    title: string;
    targetCents: number;
    deadline: string;
    rewardTitle: string;
    xpBonus: number;
  }) => Promise<void>;
}

export function GoalModal({ open, currency, onClose, onSave }: GoalModalProps) {
  const [title, setTitle] = useState('');
  const [targetStr, setTargetStr] = useState('500');
  const [deadline, setDeadline] = useState('');
  const [rewardTitle, setRewardTitle] = useState('');
  const [xpBonus, setXpBonus] = useState(250);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const parsedTarget = Number.parseFloat(targetStr);
    const targetCents = Number.isFinite(parsedTarget) ? Math.round(parsedTarget * 100) : 0;

    const validated = GoalInputSchema.safeParse({
      title,
      targetCents,
      deadline,
      rewardTitle,
      xpBonus: Math.round(Number(xpBonus) || 0),
    });

    if (!validated.success) {
      setError(validated.error.issues[0]?.message || 'Please check the goal fields.');
      return;
    }

    setSaving(true);
    try {
      await onSave(validated.data);
      onClose();
    } catch {
      setError('Unable to create savings jar right now. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/45 dark:bg-zinc-950/70 backdrop-blur-[1px]">
      <div className="w-full max-w-md bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-stone-200 dark:border-zinc-800 flex items-center justify-between">
          <h2 className="text-base font-display font-semibold text-stone-900 dark:text-zinc-100">
            New Savings Jar
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-stone-500 hover:text-stone-900 dark:text-zinc-400 dark:hover:text-stone-100 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className={LABEL_CLS}>Goal Name</label>
            <input
              type="text"
              required
              maxLength={VALIDATION_LIMITS.GOAL_TITLE_MAX}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Summer Trip Fund"
              className={INPUT_CLS}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={LABEL_CLS}>
                Target ({CURRENCY_META[currency].symbol})
              </label>
              <input
                type="number"
                min="1"
                step="1"
                required
                value={targetStr}
                onChange={(e) => setTargetStr(e.target.value)}
                className={`${INPUT_CLS} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Target Date (optional)</label>
              <input
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className={`${INPUT_CLS} font-mono tabular-nums`}
              />
            </div>
          </div>

          <div>
            <label className={LABEL_CLS}>
              Reward Treat When You Reach 100%
            </label>
            <input
              type="text"
              required
              maxLength={VALIDATION_LIMITS.REWARD_TITLE_MAX}
              value={rewardTitle}
              onChange={(e) => setRewardTitle(e.target.value)}
              placeholder="Dinner with Friends + Streak Freeze"
              className={INPUT_CLS}
            />
          </div>

          <div>
            <label className={LABEL_CLS}>Completion XP Bonus</label>
            <input
              type="number"
              min={25}
              max={2000}
              step={25}
              value={xpBonus}
              onChange={(e) => setXpBonus(Number(e.target.value))}
              className={`${INPUT_CLS} font-mono tabular-nums`}
            />
          </div>

          {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-stone-600 dark:text-zinc-300 hover:text-stone-900 dark:hover:text-white rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-xs font-semibold text-white bg-stone-900 dark:bg-emerald-700 hover:bg-stone-800 dark:hover:bg-emerald-600 rounded-lg cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Creating...' : 'Create Savings Jar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface ContributeGoalModalProps {
  goal: SavingsGoal | null;
  currency: CurrencyCode;
  onClose: () => void;
  onContribute: (goal: SavingsGoal, amountCents: number) => Promise<void>;
}

export function ContributeGoalModal({
  goal,
  currency,
  onClose,
  onContribute,
}: ContributeGoalModalProps) {
  const [amountStr, setAmountStr] = useState('25');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!goal) return null;
  const sym = CURRENCY_META[currency].symbol;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!goal) return;
    setError(null);
    const parsed = Number.parseFloat(amountStr);
    const amountCents = Number.isFinite(parsed) ? Math.round(parsed * 100) : 0;

    const validated = GoalContributionSchema.safeParse({ amountCents });
    if (!validated.success) {
      setError(validated.error.issues[0]?.message || 'Enter a valid deposit amount.');
      return;
    }

    setSaving(true);
    try {
      await onContribute(goal, validated.data.amountCents);
      onClose();
    } catch {
      setError('Unable to add deposit right now. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/45 dark:bg-zinc-950/70 backdrop-blur-[1px]">
      <div className="w-full max-w-sm bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-stone-200 dark:border-zinc-800 flex items-center justify-between">
          <h2 className="text-base font-display font-semibold text-stone-900 dark:text-zinc-100 truncate">
            Add to: {goal.title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-stone-500 hover:text-stone-900 dark:text-zinc-400 dark:hover:text-stone-100 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-4 gap-2">
            {[10, 25, 50, 100].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setAmountStr(String(preset))}
                className={`py-2 text-xs font-mono tabular-nums font-medium border rounded-lg cursor-pointer ${
                  amountStr === String(preset)
                    ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300'
                    : 'border-stone-200 dark:border-zinc-700 text-stone-700 dark:text-zinc-300 hover:bg-stone-50 dark:hover:bg-stone-800'
                }`}
              >
                +{sym}
                {preset}
              </button>
            ))}
          </div>
          <div>
            <label className={LABEL_CLS}>
              Deposit Amount ({sym})
            </label>
            <input
              type="number"
              min="1"
              step="0.01"
              required
              value={amountStr}
              onChange={(e) => setAmountStr(e.target.value)}
              className={`${INPUT_CLS} font-mono tabular-nums`}
            />
            <p className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-1">
              +20 XP instant bonus · Unlocks “{goal.rewardTitle}” at 100%
            </p>
          </div>
          {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-stone-600 dark:text-zinc-300 hover:text-stone-900 dark:hover:text-white rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Adding...' : 'Add Deposit'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface InvestmentModalProps {
  open: boolean;
  editing: InvestmentAccount | null;
  defaultCountry: CountryCode;
  presetAccountType?: string;
  currency: CurrencyCode;
  onClose: () => void;
  onSave: (payload: {
    country: CountryCode;
    accountType: string;
    accountName: string;
    institution: string;
    balanceCents: number;
    contributedCents: number;
    monthlyAutoCents: number;
    riskLevel: InvestmentRiskLevel;
    notes: string;
  }) => Promise<void>;
}

export function InvestmentModal({
  open,
  editing,
  defaultCountry,
  presetAccountType,
  currency,
  onClose,
  onSave,
}: InvestmentModalProps) {
  const initialCountry = editing?.country || defaultCountry || 'US';
  const initialOptions = COUNTRY_META[initialCountry]?.accounts || COUNTRY_META.US.accounts;

  const [country, setCountry] = useState<CountryCode>(initialCountry);
  const [accountType, setAccountType] = useState(
    editing?.accountType || presetAccountType || initialOptions[0]?.type || 'Taxable Brokerage',
  );
  const [accountName, setAccountName] = useState(
    editing?.accountName || (presetAccountType ? `My ${presetAccountType.split('(')[0].trim()}` : ''),
  );
  const [institution, setInstitution] = useState(editing?.institution || '');
  const [balanceStr, setBalanceStr] = useState(
    editing ? (editing.balanceCents / 100).toFixed(2) : '0',
  );
  const [contributedStr, setContributedStr] = useState(
    editing ? (editing.contributedCents / 100).toFixed(2) : '0',
  );
  const [monthlyAutoStr, setMonthlyAutoStr] = useState(
    editing ? (editing.monthlyAutoCents / 100).toFixed(2) : '200',
  );
  const [riskLevel, setRiskLevel] = useState<InvestmentRiskLevel>(editing?.riskLevel || 'balanced');
  const [notes, setNotes] = useState(editing?.notes || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const countryOptions = COUNTRY_META[country]?.accounts || COUNTRY_META.OTHER.accounts;
  const sym = CURRENCY_META[currency].symbol;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const bal = Number.parseFloat(balanceStr || '0');
    const contrib = Number.parseFloat(contributedStr || '0');
    const auto = Number.parseFloat(monthlyAutoStr || '0');

    const validated = InvestmentInputSchema.safeParse({
      country,
      accountType,
      accountName,
      institution,
      balanceCents: Number.isFinite(bal) && bal >= 0 ? Math.round(bal * 100) : -1,
      contributedCents: Number.isFinite(contrib) && contrib >= 0 ? Math.round(contrib * 100) : -1,
      monthlyAutoCents: Number.isFinite(auto) && auto >= 0 ? Math.round(auto * 100) : -1,
      riskLevel,
      notes,
    });

    if (!validated.success) {
      setError(validated.error.issues[0]?.message || 'Please check the account fields.');
      return;
    }

    setSaving(true);
    try {
      await onSave(validated.data);
      onClose();
    } catch {
      setError('Unable to save investment account right now. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/45 dark:bg-zinc-950/70 backdrop-blur-[1px]">
      <div className="w-full max-w-lg bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl overflow-hidden max-h-[92vh] overflow-y-auto">
        <div className="px-6 py-4 border-b border-stone-200 dark:border-zinc-800 flex items-center justify-between">
          <h2 className="text-base font-display font-semibold text-stone-900 dark:text-zinc-100">
            {editing ? 'Edit Investment Account' : 'Create Investment Account'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-stone-500 hover:text-stone-900 dark:text-zinc-400 dark:hover:text-stone-100 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={LABEL_CLS}>Country / Region</label>
              <select
                value={country}
                onChange={(e) => {
                  const next = e.target.value as CountryCode;
                  setCountry(next);
                  const first = COUNTRY_META[next]?.accounts[0]?.type;
                  if (first) setAccountType(first);
                }}
                className={INPUT_CLS}
              >
                {(Object.keys(COUNTRY_META) as CountryCode[]).map((code) => (
                  <option key={code} value={code}>
                    {COUNTRY_META[code].name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={LABEL_CLS}>Account Type</label>
              <select
                value={accountType}
                onChange={(e) => setAccountType(e.target.value)}
                className={INPUT_CLS}
              >
                {countryOptions.map((opt) => (
                  <option key={opt.type} value={opt.type}>
                    {opt.type}
                  </option>
                ))}
                {!countryOptions.some((o) => o.type === accountType) && (
                  <option value={accountType}>{accountType}</option>
                )}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={LABEL_CLS}>Account Nickname</label>
              <input
                type="text"
                required
                maxLength={VALIDATION_LIMITS.INVESTMENT_NAME_MAX}
                value={accountName}
                onChange={(e) => setAccountName(e.target.value)}
                placeholder="Retirement Index Fund"
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Broker / Bank (optional)</label>
              <input
                type="text"
                maxLength={VALIDATION_LIMITS.INVESTMENT_INSTITUTION_MAX}
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                placeholder="Vanguard, Fidelity, Zerodha..."
                className={INPUT_CLS}
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className={LABEL_CLS}>Balance ({sym})</label>
              <input
                type="number"
                min="0"
                step="0.01"
                required
                value={balanceStr}
                onChange={(e) => setBalanceStr(e.target.value)}
                className={`${INPUT_CLS} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Contributed ({sym})</label>
              <input
                type="number"
                min="0"
                step="0.01"
                required
                value={contributedStr}
                onChange={(e) => setContributedStr(e.target.value)}
                className={`${INPUT_CLS} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Monthly ({sym})</label>
              <input
                type="number"
                min="0"
                step="10"
                required
                value={monthlyAutoStr}
                onChange={(e) => setMonthlyAutoStr(e.target.value)}
                className={`${INPUT_CLS} font-mono tabular-nums`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={LABEL_CLS}>Risk Profile</label>
              <select
                value={riskLevel}
                onChange={(e) => setRiskLevel(e.target.value as InvestmentRiskLevel)}
                className={INPUT_CLS}
              >
                <option value="conservative">Conservative (Low volatility)</option>
                <option value="balanced">Balanced (Mix of equity &amp; bonds)</option>
                <option value="growth">Growth (Long-term equity)</option>
              </select>
            </div>
            <div>
              <label className={LABEL_CLS}>Holdings Note (optional)</label>
              <input
                type="text"
                maxLength={VALIDATION_LIMITS.NOTE_MAX}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="S&P 500 ETF, Nifty 50..."
                className={INPUT_CLS}
              />
            </div>
          </div>

          {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-stone-600 dark:text-zinc-300 hover:text-stone-900 dark:hover:text-white rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Saving...' : editing ? 'Save Account' : 'Create Account'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface ContributeInvestmentModalProps {
  account: InvestmentAccount | null;
  currency: CurrencyCode;
  onClose: () => void;
  onContribute: (account: InvestmentAccount, amountCents: number) => Promise<void>;
}

export function ContributeInvestmentModal({
  account,
  currency,
  onClose,
  onContribute,
}: ContributeInvestmentModalProps) {
  const [amountStr, setAmountStr] = useState('100');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!account) return null;
  const sym = CURRENCY_META[currency].symbol;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!account) return;
    setError(null);
    const parsed = Number.parseFloat(amountStr);
    const amountCents = Number.isFinite(parsed) ? Math.round(parsed * 100) : 0;

    const validated = InvestmentContributionSchema.safeParse({ amountCents });
    if (!validated.success) {
      setError(validated.error.issues[0]?.message || 'Enter a valid contribution.');
      return;
    }

    setSaving(true);
    try {
      await onContribute(account, validated.data.amountCents);
      onClose();
    } catch {
      setError('Unable to record contribution right now. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/45 dark:bg-zinc-950/70 backdrop-blur-[1px]">
      <div className="w-full max-w-sm bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-stone-200 dark:border-zinc-800 flex items-center justify-between">
          <h2 className="text-base font-display font-semibold text-stone-900 dark:text-zinc-100 truncate">
            Invest in {account.accountName}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-stone-500 hover:text-stone-900 dark:text-zinc-400 dark:hover:text-stone-100 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-4 gap-2">
            {[50, 100, 250, 500].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setAmountStr(String(preset))}
                className={`py-2 text-xs font-mono tabular-nums font-medium border rounded-lg cursor-pointer ${
                  amountStr === String(preset)
                    ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300'
                    : 'border-stone-200 dark:border-zinc-700 text-stone-700 dark:text-zinc-300 hover:bg-stone-50 dark:hover:bg-stone-800'
                }`}
              >
                +{sym}
                {preset}
              </button>
            ))}
          </div>
          <div>
            <label className={LABEL_CLS}>Contribution ({sym})</label>
            <input
              type="number"
              min="1"
              step="0.01"
              required
              value={amountStr}
              onChange={(e) => setAmountStr(e.target.value)}
              className={`${INPUT_CLS} font-mono tabular-nums`}
            />
            <p className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-1">
              +25 XP investing consistency bonus
            </p>
          </div>
          {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-stone-600 dark:text-zinc-300 hover:text-stone-900 dark:hover:text-white rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Recording...' : 'Record Contribution'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface SettingsModalProps {
  open: boolean;
  uid: string;
  profile: UserProfile;
  currentLanguage: LanguageCode;
  currentTheme: ThemeMode;
  currentCountry: CountryCode;
  currentTimeoutMinutes: SessionTimeoutMinutes;
  hasPinConfigured: boolean;
  onSavePin: (pin: string) => Promise<void>;
  onClearPin: () => void;
  onLockNow: () => void;
  onUpdateTimeout: (minutes: SessionTimeoutMinutes) => void;
  onClose: () => void;
  onSave: (payload: {
    displayName: string;
    currency: CurrencyCode;
    monthlyBudgetCents: number;
    country: CountryCode;
    language: LanguageCode;
    theme: ThemeMode;
    dailyReminderEnabled: boolean;
  }) => Promise<void>;
}

export function SettingsModal({
  open,
  profile,
  currentLanguage,
  currentTheme,
  currentCountry,
  currentTimeoutMinutes,
  hasPinConfigured,
  onSavePin,
  onClearPin,
  onLockNow,
  onUpdateTimeout,
  onClose,
  onSave,
}: SettingsModalProps) {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [currency, setCurrency] = useState<CurrencyCode>(profile.currency);
  const [budgetStr, setBudgetStr] = useState(String(Math.round(profile.monthlyBudgetCents / 100)));
  const [country, setCountry] = useState<CountryCode>(currentCountry);
  const [language, setLanguage] = useState<LanguageCode>(currentLanguage);
  const [theme, setTheme] = useState<ThemeMode>(currentTheme);
  const [timeoutMinutes, setTimeoutMinutes] = useState<SessionTimeoutMinutes>(currentTimeoutMinutes);
  const [pinInput, setPinInput] = useState('');
  const [pinMsg, setPinMsg] = useState<string | null>(null);
  const [dailyReminderEnabled, setDailyReminderEnabled] = useState(
    profile.dailyReminderEnabled !== false,
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  async function handleSavePinClick() {
    setError(null);
    setPinMsg(null);
    const parsed = PinCodeSchema.safeParse(pinInput);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'PIN must be 4 to 6 digits.');
      return;
    }
    await onSavePin(parsed.data);
    setPinInput('');
    setPinMsg('Quick PIN updated on this device.');
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const parsedBudget = Number.parseFloat(budgetStr || '0');
    const monthlyBudgetCents = Number.isFinite(parsedBudget) && parsedBudget >= 0 ? Math.round(parsedBudget * 100) : -1;

    const validated = SettingsInputSchema.safeParse({
      displayName,
      currency,
      monthlyBudgetCents,
      country,
      language,
      theme,
      dailyReminderEnabled,
    });

    if (!validated.success) {
      setError(validated.error.issues[0]?.message || 'Please check your settings.');
      return;
    }

    setSaving(true);
    try {
      onUpdateTimeout(timeoutMinutes);
      await onSave({
        displayName: validated.data.displayName,
        currency: validated.data.currency,
        monthlyBudgetCents: validated.data.monthlyBudgetCents,
        country,
        language,
        theme,
        dailyReminderEnabled,
      });
      onClose();
    } catch {
      setError('Unable to save settings right now. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/45 dark:bg-zinc-950/70 backdrop-blur-[1px]">
      <div className="w-full max-w-md bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl overflow-hidden max-h-[92vh] overflow-y-auto">
        <div className="px-6 py-4 border-b border-stone-200 dark:border-zinc-800 flex items-center justify-between">
          <h2 className="text-base font-display font-semibold text-stone-900 dark:text-zinc-100">
            Personal Settings &amp; Security
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="p-1.5 text-stone-500 hover:text-stone-900 dark:text-zinc-400 dark:hover:text-stone-100 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className={LABEL_CLS}>Your Friendly Name</label>
            <input
              type="text"
              required
              maxLength={VALIDATION_LIMITS.DISPLAY_NAME_MAX}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className={INPUT_CLS}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={LABEL_CLS}>Currency</label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                className={INPUT_CLS}
              >
                {(Object.keys(CURRENCY_META) as CurrencyCode[]).map((code) => (
                  <option key={code} value={code}>
                    {CURRENCY_META[code].label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={LABEL_CLS}>
                Monthly Budget ({CURRENCY_META[currency].symbol})
              </label>
              <input
                type="number"
                min="0"
                step="50"
                required
                value={budgetStr}
                onChange={(e) => setBudgetStr(e.target.value)}
                className={`${INPUT_CLS} font-mono tabular-nums`}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={LABEL_CLS}>Country (Investments)</label>
              <select
                value={country}
                onChange={(e) => setCountry(e.target.value as CountryCode)}
                className={INPUT_CLS}
              >
                {(Object.keys(COUNTRY_META) as CountryCode[]).map((code) => (
                  <option key={code} value={code}>
                    {COUNTRY_META[code].name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={LABEL_CLS}>Language</label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as LanguageCode)}
                className={INPUT_CLS}
              >
                {(Object.keys(LANGUAGE_META) as LanguageCode[]).map((code) => (
                  <option key={code} value={code}>
                    {LANGUAGE_META[code].label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className={LABEL_CLS}>Appearance Theme</label>
            <div className="grid grid-cols-2 gap-2 p-1 bg-stone-100 dark:bg-zinc-800 rounded-lg">
              {(['light', 'dark'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setTheme(mode)}
                  className={`py-2 text-xs font-medium rounded-md capitalize cursor-pointer ${
                    theme === mode
                      ? 'bg-white dark:bg-zinc-900 text-stone-900 dark:text-zinc-100 shadow-xs'
                      : 'text-stone-600 dark:text-zinc-400'
                  }`}
                >
                  {mode} Mode
                </button>
              ))}
            </div>
          </div>

          {/* Security: Auto-Logout & Device PIN */}
          <div className="pt-3 border-t border-stone-200 dark:border-zinc-800 space-y-3">
            <div>
              <label className={LABEL_CLS}>Automatic Session Timeout (Inactivity Logout)</label>
              <select
                value={timeoutMinutes}
                onChange={(e) => setTimeoutMinutes(Number(e.target.value) as SessionTimeoutMinutes)}
                className={INPUT_CLS}
              >
                {SESSION_TIMEOUT_OPTIONS.map((mins) => (
                  <option key={mins} value={mins}>
                    Log out automatically after {mins} minutes idle
                  </option>
                ))}
              </select>
            </div>

            <div className="p-3.5 rounded-lg bg-[#FAF9F6] dark:bg-zinc-800/50 border border-stone-200 dark:border-zinc-700 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-stone-800 dark:text-zinc-200">
                  Quick Unlock PIN ({hasPinConfigured ? 'Active on device' : 'Not set'})
                </span>
                {hasPinConfigured && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onLockNow();
                      }}
                      className="text-[11px] font-medium text-emerald-800 dark:text-emerald-400 hover:underline cursor-pointer"
                    >
                      Lock now
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onClearPin();
                        setPinMsg('Quick PIN removed from this device.');
                      }}
                      className="text-[11px] font-medium text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                    >
                      Remove PIN
                    </button>
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="password"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={6}
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder={hasPinConfigured ? 'Enter new 4–6 digit PIN' : 'Set 4–6 digit PIN'}
                  className={`${INPUT_CLS} font-mono`}
                />
                <button
                  type="button"
                  onClick={() => void handleSavePinClick()}
                  className="px-3.5 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-700 dark:hover:bg-emerald-600 rounded-lg whitespace-nowrap cursor-pointer"
                >
                  {hasPinConfigured ? 'Change PIN' : 'Set PIN'}
                </button>
              </div>
              {pinMsg && <p className="text-[11px] text-emerald-700 dark:text-emerald-400">{pinMsg}</p>}
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-xs text-stone-700 dark:text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={dailyReminderEnabled}
              onChange={(e) => setDailyReminderEnabled(e.target.checked)}
              className="rounded border-stone-300 dark:border-zinc-600 text-emerald-700 focus:ring-emerald-600"
            />
            Notify me to open the app and log expenses 3 times daily
          </label>

          {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-stone-600 dark:text-zinc-300 hover:text-stone-900 dark:hover:text-white rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-xs font-semibold text-white bg-stone-900 dark:bg-emerald-700 hover:bg-stone-800 dark:hover:bg-emerald-600 rounded-lg cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
