import { useState } from 'react';
import { Award, CheckCircle2, Lock } from 'lucide-react';
import {
  BADGE_CATALOG,
  formatMoney,
  getLevelProgress,
  RANK_TITLES,
  type BadgeEvaluationContext,
  type UnlockedBadge,
} from '../types/ledger';

interface BadgesAndRanksViewProps {
  context: BadgeEvaluationContext;
  unlockedBadges: UnlockedBadge[];
}

export function BadgesAndRanksView({ context, unlockedBadges }: BadgesAndRanksViewProps) {
  const [filter, setFilter] = useState<'All' | 'Consistency' | 'Savings' | 'Mastery'>('All');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const { profile } = context;
  const levelInfo = getLevelProgress(profile.xp);
  const unlockedMap = new Map(unlockedBadges.map((b) => [b.badgeKey, b]));

  const filteredCatalog =
    filter === 'All' ? BADGE_CATALOG : BADGE_CATALOG.filter((b) => b.category === filter);

  const unlockedCount = BADGE_CATALOG.filter(
    (b) => unlockedMap.has(b.key) || b.evaluate(context).unlocked,
  ).length;

  return (
    <div className="space-y-8">
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
              Level {levelInfo.level} · {levelInfo.rankTitle}
            </p>
            <h2 className="text-2xl font-display font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Your Badges &amp; Levels
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Earn XP every time you log expenses, complete daily habits, invest, or fill a savings jar.
            </p>
          </div>
          <div className="grid grid-cols-3 gap-6 shrink-0 border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800 pt-4 lg:pt-0 lg:pl-6">
            <div>
              <span className="text-xs text-slate-500 dark:text-slate-400 block">Total XP</span>
              <span className="text-lg font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                {profile.xp.toLocaleString()}
              </span>
            </div>
            <div>
              <span className="text-xs text-slate-500 dark:text-slate-400 block">Badges Earned</span>
              <span className="text-lg font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                {unlockedCount}/{BADGE_CATALOG.length}
              </span>
            </div>
            <div>
              <span className="text-xs text-slate-500 dark:text-slate-400 block">Saved via Habits</span>
              <span className="text-lg font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                {formatMoney(profile.totalHabitSavedCents, profile.currency, true)}
              </span>
            </div>
          </div>
        </div>

        <div className="mt-6 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-700 dark:text-slate-300">
              Next Level: Level {levelInfo.level + 1} (
              {RANK_TITLES[Math.min(levelInfo.level, RANK_TITLES.length - 1)]})
            </span>
            <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {levelInfo.xpIntoLevel} / {levelInfo.nextLevelXp - levelInfo.currentFloorXp} XP ({levelInfo.pct}%)
            </span>
          </div>
          <div className="h-2.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-emerald-600 rounded-full transition-all duration-300"
              style={{ width: `${Math.max(3, levelInfo.pct)}%` }}
            />
          </div>
        </div>
      </section>

      <section className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h3 className="text-base font-display font-semibold text-slate-900 dark:text-slate-100">
            Achievement Badges
          </h3>
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            {(['All', 'Consistency', 'Savings', 'Mastery'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filter === tab
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredCatalog.map((badge) => {
            const evalResult = badge.evaluate(context);
            const isUnlocked = unlockedMap.has(badge.key) || evalResult.unlocked;
            const pct = Math.min(100, Math.round((evalResult.progress / Math.max(1, evalResult.target)) * 100));
            const imgBroken = failedImages[badge.key];

            return (
              <div
                key={badge.key}
                className={`bg-white dark:bg-slate-900 border rounded-xl p-5 flex items-start gap-4 transition-colors ${
                  isUnlocked
                    ? 'border-slate-200 dark:border-slate-800'
                    : 'border-slate-200/80 dark:border-slate-800/70 opacity-85'
                }`}
              >
                <div className="w-16 h-16 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 overflow-hidden shrink-0 relative">
                  {!imgBroken ? (
                    <img
                      src={badge.image}
                      alt={badge.title}
                      referrerPolicy="no-referrer"
                      onError={() => setFailedImages((prev) => ({ ...prev, [badge.key]: true }))}
                      className={`w-full h-full object-cover ${isUnlocked ? '' : 'grayscale opacity-45'}`}
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <Award className={`w-7 h-7 ${isUnlocked ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-400'}`} />
                    </div>
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span>
                      {badge.category} · {badge.xpHint}
                    </span>
                    {isUnlocked ? (
                      <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400 shrink-0">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Unlocked
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-slate-400 shrink-0">
                        <Lock className="w-3 h-3" />
                        Locked
                      </span>
                    )}
                  </div>
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-1 truncate">
                    {badge.title}
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed mt-1">
                    {badge.description}
                  </p>

                  {!isUnlocked && (
                    <div className="mt-3 space-y-1">
                      <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        <span>Progress</span>
                        <span>
                          {evalResult.progress} / {evalResult.target}
                        </span>
                      </div>
                      <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-slate-800 dark:bg-emerald-500 rounded-full"
                          style={{ width: `${Math.max(4, pct)}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
