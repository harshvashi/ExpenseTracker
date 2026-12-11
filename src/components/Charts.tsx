import { useState } from 'react';
import { formatMoney, getIsoDateOffset, type CurrencyCode, type HabitLog, type Transaction } from '../types/ledger';

interface CashflowChartProps {
  transactions: Transaction[];
  habitLogs: HabitLog[];
  monthlyBudgetCents: number;
  currency: CurrencyCode;
}

export function CashflowAndHabitChart({
  transactions,
  habitLogs,
  monthlyBudgetCents,
  currency,
}: CashflowChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const days = Array.from({ length: 14 }, (_, i) => {
    const date = getIsoDateOffset(i - 13);
    const daySpent = transactions
      .filter((t) => t.type === 'expense' && t.occurredOn === date)
      .reduce((sum, t) => sum + t.amountCents, 0);
    const dayHabits = habitLogs.filter((l) => l.completedOn === date).length;
    const label = new Date(`${date}T12:00:00`).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    });
    return { date, label, daySpent, dayHabits };
  });

  const dailyTargetCents = Math.max(500, Math.round(monthlyBudgetCents / 30));
  const maxSpent = Math.max(dailyTargetCents * 1.35, ...days.map((d) => d.daySpent), 2000);
  const chartHeight = 168;
  const targetLineY = chartHeight - Math.round((dailyTargetCents / maxSpent) * chartHeight);

  const activeDay = hoveredIdx !== null ? days[hoveredIdx] : days[days.length - 1];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-stone-500 dark:text-zinc-400">
            {activeDay.label} · Daily allowance {formatMoney(dailyTargetCents, currency, true)}
          </p>
          <div className="flex items-baseline gap-3 mt-1">
            <span className="text-xl font-semibold font-mono tabular-nums text-stone-900 dark:text-zinc-100">
              {formatMoney(activeDay.daySpent, currency)}
            </span>
            <span className="text-xs font-medium text-emerald-800 dark:text-emerald-400 font-mono tabular-nums">
              {activeDay.dayHabits} {activeDay.dayHabits === 1 ? 'habit' : 'habits'}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-4 text-xs text-stone-500 dark:text-zinc-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-stone-800 dark:bg-zinc-300 inline-block" />
            Under pace
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-emerald-700 dark:bg-emerald-500 inline-block" />
            Under + habit
          </span>
        </div>
      </div>

      <div className="relative pt-2">
        <div
          className="absolute left-0 right-0 border-t border-dashed border-amber-600/60 pointer-events-none z-10"
          style={{ top: `${targetLineY + 8}px` }}
        />
        <div className="grid grid-cols-[repeat(14,minmax(0,1fr))] gap-1.5 items-end h-[168px]">
          {days.map((day, idx) => {
            const barHeight = day.daySpent > 0 ? Math.max(6, Math.round((day.daySpent / maxSpent) * chartHeight)) : 3;
            const underPace = day.daySpent <= dailyTargetCents;
            const isHovered = hoveredIdx === idx;
            const barColor =
              day.daySpent === 0
                ? day.dayHabits > 0
                  ? 'bg-emerald-600 dark:bg-emerald-500'
                  : 'bg-stone-200 dark:bg-zinc-800'
                : underPace && day.dayHabits > 0
                  ? 'bg-emerald-700 dark:bg-emerald-500'
                  : underPace
                    ? 'bg-stone-800 dark:bg-zinc-300'
                    : 'bg-red-600 dark:bg-red-500';

            return (
              <button
                key={day.date}
                type="button"
                onMouseEnter={() => setHoveredIdx(idx)}
                onFocus={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                aria-label={`${day.label}: ${formatMoney(day.daySpent, currency)} spent, ${day.dayHabits} habits`}
                className="group flex flex-col items-center justify-end h-full focus:outline-none cursor-pointer"
              >
                <div className="w-full flex flex-col items-center justify-end flex-1">
                  <div
                    className={`w-full max-w-[20px] rounded-t-xs transition-opacity duration-150 ${barColor} ${
                      isHovered
                        ? 'opacity-100 ring-2 ring-stone-900/20 dark:ring-white/25'
                        : 'opacity-85 group-hover:opacity-100'
                    }`}
                    style={{ height: `${barHeight}px` }}
                  />
                </div>
                <span className="mt-2 text-[10px] font-mono tabular-nums text-stone-400 dark:text-zinc-500">
                  {idx % 2 === 0 || idx === 13 ? day.date.slice(8) : ''}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

interface CategoryBreakdownProps {
  transactions: Transaction[];
  currency: CurrencyCode;
}

export function CategoryBreakdownList({ transactions, currency }: CategoryBreakdownProps) {
  const monthPrefix = new Date().toISOString().slice(0, 7);
  const monthExpenses = transactions.filter((t) => t.type === 'expense' && t.occurredOn.startsWith(monthPrefix));
  const totalSpent = monthExpenses.reduce((sum, t) => sum + t.amountCents, 0);

  const grouped = Object.entries(
    monthExpenses.reduce<Record<string, number>>((acc, tx) => {
      acc[tx.category] = (acc[tx.category] || 0) + tx.amountCents;
      return acc;
    }, {}),
  )
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  if (grouped.length === 0) {
    return (
      <div className="py-5 text-xs text-stone-500 dark:text-zinc-400">
        No expenses recorded this month yet.
      </div>
    );
  }

  return (
    <div className="space-y-3.5">
      {grouped.map(([category, cents]) => {
        const pct = totalSpent > 0 ? Math.round((cents / totalSpent) * 100) : 0;
        return (
          <div key={category} className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-stone-800 dark:text-zinc-200">{category}</span>
              <span className="font-mono tabular-nums text-stone-600 dark:text-zinc-400">
                {formatMoney(cents, currency, true)} · {pct}%
              </span>
            </div>
            <div className="h-1.5 w-full bg-stone-100 dark:bg-zinc-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-stone-800 dark:bg-emerald-500 rounded-full transition-all duration-300"
                style={{ width: `${Math.max(4, pct)}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

interface ConsistencyHeatmapProps {
  habitLogs: HabitLog[];
  transactions: Transaction[];
}

export function ConsistencyHeatmap({ habitLogs, transactions }: ConsistencyHeatmapProps) {
  const cells = Array.from({ length: 35 }, (_, i) => {
    const date = getIsoDateOffset(i - 34);
    const habitsCount = habitLogs.filter((l) => l.completedOn === date).length;
    const txCount = transactions.filter((t) => t.occurredOn === date).length;
    const score = habitsCount * 2 + (txCount > 0 ? 1 : 0);
    return { date, habitsCount, txCount, score };
  });

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs text-stone-500 dark:text-zinc-400">
        <span>Last 35 days</span>
        <span>Habits &amp; expense check-ins</span>
      </div>
      <div className="grid grid-cols-7 gap-1.5">
        {cells.map((cell) => {
          const tone =
            cell.score >= 4
              ? 'bg-emerald-800 border-emerald-900 dark:bg-emerald-600 dark:border-emerald-500'
              : cell.score >= 2
                ? 'bg-emerald-600 border-emerald-700 dark:bg-emerald-700 dark:border-emerald-600'
                : cell.score >= 1
                  ? 'bg-emerald-100 dark:bg-emerald-950/80 border-emerald-200 dark:border-emerald-800'
                  : 'bg-stone-100 dark:bg-zinc-800/80 border-stone-200 dark:border-zinc-700/80';
          return (
            <div
              key={cell.date}
              title={`${cell.date}: ${cell.habitsCount} habits, ${cell.txCount} expenses`}
              className={`h-8 rounded-md border flex items-center justify-center text-[11px] font-mono tabular-nums ${tone} ${
                cell.score >= 2 ? 'text-white' : 'text-stone-500 dark:text-zinc-400'
              }`}
            >
              {cell.date.slice(8)}
            </div>
          );
        })}
      </div>
    </div>
  );
}
