import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import {
  CATEGORIES,
  CURRENCY_META,
  getTodayIsoDate,
  VALIDATION_LIMITS,
  type CurrencyCode,
  type Habit,
  type HabitFrequency,
  type SavingsGoal,
  type Transaction,
  type TransactionCategory,
  type TransactionType,
  type UserProfile,
} from '../types/ledger';
import {
  GoalContributionSchema,
  GoalInputSchema,
  HabitInputSchema,
  SettingsInputSchema,
  TransactionInputSchema,
} from '../validation/schemas';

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
      setError(validated.error.issues[0]?.message || 'Please check the entry fields.');
      return;
    }

    setSaving(true);
    try {
      await onSave(validated.data);
      onClose();
    } catch {
      setError('Unable to save transaction right now. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/35 backdrop-blur-[1px]">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-base font-display font-semibold text-slate-900">
              {editing ? 'Edit Ledger Entry' : 'Log Ledger Entry'}
            </h2>
            {!editing && (
              <p className="text-xs text-emerald-700 mt-0.5">+15 XP · Extends daily streak</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => {
                setType('expense');
                if (category === 'Salary' || category === 'Freelance') setCategory('Food & Dining');
              }}
              className={`py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                type === 'expense' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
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
                type === 'income' ? 'bg-white text-emerald-800 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Income
            </button>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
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
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Date</label>
              <input
                type="date"
                required
                value={occurredOn}
                onChange={(e) => setOccurredOn(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {type === 'expense' ? 'Merchant' : 'Source'}
              </label>
              <input
                type="text"
                required
                maxLength={VALIDATION_LIMITS.MERCHANT_MAX}
                value={merchant}
                onChange={(e) => setMerchant(e.target.value)}
                placeholder={type === 'expense' ? 'Whole Foods' : 'Client Retainer'}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as TransactionCategory)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600"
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
            <label className="block text-xs font-medium text-slate-700 mb-1">Note (optional)</label>
            <input
              type="text"
              maxLength={VALIDATION_LIMITS.NOTE_MAX}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Groceries, coffee, or reflection"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600"
            />
          </div>

          {type === 'expense' && (
            <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={isEssential}
                onChange={(e) => setIsEssential(e.target.checked)}
                className="rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
              />
              Essential expense (housing, groceries, utilities, transit, health)
            </label>
          )}

          {error && <p className="text-xs text-red-600">{error}</p>}

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Log Entry'}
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
    title: string;
    description: string;
    frequency: HabitFrequency;
    xpReward: number;
    estimatedSaveCents: number;
    linkedGoalId: string;
  }) => Promise<void>;
}

export function HabitModal({
  open,
  editing,
  goals,
  currency,
  onClose,
  onSave,
}: HabitModalProps) {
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/35 backdrop-blur-[1px]">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-display font-semibold text-slate-900">
            {editing ? 'Edit Financial Habit' : 'Create Financial Habit'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Habit Title</label>
            <input
              type="text"
              required
              maxLength={VALIDATION_LIMITS.HABIT_TITLE_MAX}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Pack Lunch Instead of Delivery"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Why It Matters (optional)</label>
            <input
              type="text"
              maxLength={VALIDATION_LIMITS.HABIT_DESC_MAX}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Saves ~$12/day toward emergency runway"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Cadence</label>
              <select
                value={frequency}
                onChange={(e) => setFrequency(e.target.value as HabitFrequency)}
                className="w-full px-2.5 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="daily">Daily</option>
                <option value="weekdays">Weekdays</option>
                <option value="weekly">Weekly</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Est. Saved ({CURRENCY_META[currency].symbol})
              </label>
              <input
                type="number"
                step="0.50"
                min="0"
                value={saveStr}
                onChange={(e) => setSaveStr(e.target.value)}
                className="w-full px-2.5 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">XP Reward</label>
              <input
                type="number"
                min={5}
                max={200}
                value={xpReward}
                onChange={(e) => setXpReward(Number(e.target.value))}
                className="w-full px-2.5 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Auto-Sweep Savings Into Milestone
            </label>
            <select
              value={linkedGoalId}
              onChange={(e) => setLinkedGoalId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              <option value="">None (track XP &amp; streak only)</option>
              {activeGoals.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-slate-500 mt-1">
              Checking off this habit automatically credits its estimated savings to the linked goal.
            </p>
          </div>

          {error && <p className="text-xs text-red-600">{error}</p>}

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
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
      setError(validated.error.issues[0]?.message || 'Please check the milestone fields.');
      return;
    }

    setSaving(true);
    try {
      await onSave(validated.data);
      onClose();
    } catch {
      setError('Unable to create milestone right now. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/35 backdrop-blur-[1px]">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-display font-semibold text-slate-900">
            New Savings Milestone
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Milestone Title</label>
            <input
              type="text"
              required
              maxLength={VALIDATION_LIMITS.GOAL_TITLE_MAX}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Emergency Reserve Vault"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Target ({CURRENCY_META[currency].symbol})
              </label>
              <input
                type="number"
                min="1"
                step="1"
                required
                value={targetStr}
                onChange={(e) => setTargetStr(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Target Date (optional)</label>
              <input
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Gamified Reward Upon Completion
            </label>
            <input
              type="text"
              required
              maxLength={VALIDATION_LIMITS.REWARD_TITLE_MAX}
              value={rewardTitle}
              onChange={(e) => setRewardTitle(e.target.value)}
              placeholder="Guilt-Free Sushi Night + Streak Freeze"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Completion XP Bonus</label>
            <input
              type="number"
              min={25}
              max={2000}
              step={25}
              value={xpBonus}
              onChange={(e) => setXpBonus(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
            />
          </div>

          {error && <p className="text-xs text-red-600">{error}</p>}

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Creating...' : 'Create Milestone'}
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/35 backdrop-blur-[1px]">
      <div className="w-full max-w-sm bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-display font-semibold text-slate-900 truncate">
            Fund: {goal.title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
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
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                    : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                +{sym}
                {preset}
              </button>
            ))}
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Deposit Amount ({sym})
            </label>
            <input
              type="number"
              min="1"
              step="0.01"
              required
              value={amountStr}
              onChange={(e) => setAmountStr(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
            />
            <p className="text-[11px] text-emerald-700 mt-1">
              +20 XP instant bonus · Unlocks "{goal.rewardTitle}" at 100%
            </p>
          </div>
          {error && <p className="text-xs text-red-600">{error}</p>}
          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Depositing...' : 'Add Deposit'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface SettingsModalProps {
  open: boolean;
  profile: UserProfile;
  onClose: () => void;
  onSave: (payload: {
    displayName: string;
    currency: CurrencyCode;
    monthlyBudgetCents: number;
  }) => Promise<void>;
}

export function SettingsModal({ open, profile, onClose, onSave }: SettingsModalProps) {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [currency, setCurrency] = useState<CurrencyCode>(profile.currency);
  const [budgetStr, setBudgetStr] = useState(String(Math.round(profile.monthlyBudgetCents / 100)));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const parsedBudget = Number.parseFloat(budgetStr || '0');
    const monthlyBudgetCents = Number.isFinite(parsedBudget) && parsedBudget >= 0 ? Math.round(parsedBudget * 100) : -1;

    const validated = SettingsInputSchema.safeParse({
      displayName,
      currency,
      monthlyBudgetCents,
    });

    if (!validated.success) {
      setError(validated.error.issues[0]?.message || 'Please check your preferences.');
      return;
    }

    setSaving(true);
    try {
      await onSave(validated.data);
      onClose();
    } catch {
      setError('Unable to save preferences right now. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/35 backdrop-blur-[1px]">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-display font-semibold text-slate-900">
            Workspace Preferences
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Display Name</label>
            <input
              type="text"
              required
              maxLength={VALIDATION_LIMITS.DISPLAY_NAME_MAX}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Currency</label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                {(Object.keys(CURRENCY_META) as CurrencyCode[]).map((code) => (
                  <option key={code} value={code}>
                    {CURRENCY_META[code].label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Monthly Budget ({CURRENCY_META[currency].symbol})
              </label>
              <input
                type="number"
                min="0"
                step="50"
                required
                value={budgetStr}
                onChange={(e) => setBudgetStr(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
              />
            </div>
          </div>
          {error && <p className="text-xs text-red-600">{error}</p>}
          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Preferences'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
