import { useMemo, useState } from 'react';
import { Globe2, Landmark, Pencil, Plus, Trash2, TrendingUp } from 'lucide-react';
import {
  COUNTRY_META,
  formatMoney,
  type CountryCode,
  type CurrencyCode,
  type InvestmentAccount,
} from '../types/ledger';
import type { TranslationBundle } from '../i18n/translations';

interface InvestmentsViewProps {
  investments: InvestmentAccount[];
  currency: CurrencyCode;
  country: CountryCode;
  t: TranslationBundle;
  onChangeCountry: (country: CountryCode) => void;
  onAddAccount: (presetAccountType?: string) => void;
  onEditAccount: (account: InvestmentAccount) => void;
  onContributeAccount: (account: InvestmentAccount) => void;
  onDeleteAccount: (id: string) => void;
}

export function InvestmentsView({
  investments,
  currency,
  country,
  t,
  onChangeCountry,
  onAddAccount,
  onEditAccount,
  onContributeAccount,
  onDeleteAccount,
}: InvestmentsViewProps) {
  const [countryFilter, setCountryFilter] = useState<'all' | CountryCode>('all');
  const countryInfo = COUNTRY_META[country] || COUNTRY_META.US;

  const stats = useMemo(() => {
    const totalBalance = investments.reduce((sum, i) => sum + i.balanceCents, 0);
    const totalContributed = investments.reduce((sum, i) => sum + i.contributedCents, 0);
    const monthlyAuto = investments.reduce((sum, i) => sum + i.monthlyAutoCents, 0);
    const gainCents = totalBalance - totalContributed;
    const gainPct =
      totalContributed > 0 ? Math.round((gainCents / totalContributed) * 1000) / 10 : 0;
    return { totalBalance, totalContributed, monthlyAuto, gainCents, gainPct };
  }, [investments]);

  const visibleAccounts = useMemo(() => {
    if (countryFilter === 'all') return investments;
    return investments.filter((inv) => inv.country === countryFilter);
  }, [investments, countryFilter]);

  return (
    <div className="space-y-6">
      {/* Header + Unified Portfolio Strip */}
      <section className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl overflow-hidden">
        <div className="p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5 border-b border-stone-200 dark:border-zinc-800">
          <div className="space-y-1">
            <h2 className="text-lg font-display font-bold text-stone-900 dark:text-zinc-100">
              {t.investmentsTitle}
            </h2>
            <p className="text-sm text-stone-600 dark:text-zinc-400">
              {t.investmentsSubtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <label className="flex items-center gap-2 text-xs font-medium text-stone-700 dark:text-zinc-300">
              <Globe2 className="w-4 h-4 text-emerald-800 dark:text-emerald-400 shrink-0" />
              <span className="whitespace-nowrap">{t.countryLabel}:</span>
              <select
                value={country}
                onChange={(e) => onChangeCountry(e.target.value as CountryCode)}
                className="px-3 py-2 text-xs font-semibold border border-stone-200 dark:border-zinc-700 rounded-lg bg-[#F6F5F1] dark:bg-zinc-800 text-stone-900 dark:text-zinc-100 focus:outline-none focus:border-emerald-700"
              >
                {(Object.keys(COUNTRY_META) as CountryCode[]).map((code) => (
                  <option key={code} value={code}>
                    {COUNTRY_META[code].name}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              onClick={() => onAddAccount()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-700 dark:hover:bg-emerald-600 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {t.newInvestmentBtn}
            </button>
          </div>
        </div>

        {/* Single Divided Summary Strip (replaces 3 floating identical cards) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-stone-200 dark:divide-zinc-800">
          <div className="p-5">
            <p className="text-xs font-medium text-stone-500 dark:text-zinc-400">{t.totalPortfolio}</p>
            <p className="text-2xl font-mono tabular-nums font-semibold text-stone-900 dark:text-zinc-100 mt-1.5">
              {formatMoney(stats.totalBalance, currency)}
            </p>
            <p
              className={`text-xs font-mono tabular-nums mt-1.5 ${
                stats.gainCents >= 0
                  ? 'text-emerald-800 dark:text-emerald-400'
                  : 'text-red-600 dark:text-red-400'
              }`}
            >
              {stats.gainCents >= 0 ? '+' : ''}
              {formatMoney(stats.gainCents, currency)} ({stats.gainPct >= 0 ? '+' : ''}
              {stats.gainPct}%)
            </p>
          </div>

          <div className="p-5">
            <p className="text-xs font-medium text-stone-500 dark:text-zinc-400">{t.totalInvested}</p>
            <p className="text-2xl font-mono tabular-nums font-semibold text-stone-900 dark:text-zinc-100 mt-1.5">
              {formatMoney(stats.totalContributed, currency)}
            </p>
            <p className="text-xs text-stone-500 dark:text-zinc-400 mt-1.5">
              {investments.length} {investments.length === 1 ? 'account' : 'accounts'}
            </p>
          </div>

          <div className="p-5">
            <p className="text-xs font-medium text-stone-500 dark:text-zinc-400">{t.monthlyAutoInvest}</p>
            <p className="text-2xl font-mono tabular-nums font-semibold text-emerald-800 dark:text-emerald-400 mt-1.5">
              {formatMoney(stats.monthlyAuto, currency)}
            </p>
            <p className="text-xs text-stone-500 dark:text-zinc-400 mt-1.5">
              Monthly contribution plan
            </p>
          </div>
        </div>
      </section>

      {/* Country Account Directory (flat divided directory rows instead of nested cards) */}
      <section className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-stone-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-display font-semibold text-stone-900 dark:text-zinc-100">
              {t.recommendedAccountsTitle} {countryInfo.name}
            </h3>
            <p className="text-xs text-stone-500 dark:text-zinc-400 mt-0.5">
              Select any local account template to prefill a new account.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:gap-px bg-stone-200 dark:bg-zinc-800">
          {countryInfo.accounts.map((opt) => (
            <button
              key={opt.type}
              type="button"
              onClick={() => onAddAccount(opt.type)}
              className="text-left p-5 bg-white dark:bg-zinc-900 hover:bg-[#FAF9F6] dark:hover:bg-zinc-800/70 transition-colors cursor-pointer group flex items-start justify-between gap-4"
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold text-stone-900 dark:text-zinc-100 group-hover:text-emerald-800 dark:group-hover:text-emerald-400">
                  {opt.type}
                </p>
                <p className="text-xs text-emerald-800 dark:text-emerald-400 mt-1 font-medium">
                  {opt.taxBenefit}
                </p>
                <p className="text-xs text-stone-500 dark:text-zinc-400 mt-0.5">
                  {opt.typicalUse}
                </p>
              </div>
              <Plus className="w-4 h-4 text-stone-400 group-hover:text-emerald-700 dark:group-hover:text-emerald-400 shrink-0 mt-0.5" />
            </button>
          ))}
        </div>
      </section>

      {/* User's Created Investment Accounts */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-base font-display font-semibold text-stone-900 dark:text-zinc-100">
            Your Accounts
          </h3>
          {investments.length > 0 && (
            <div className="flex items-center gap-1 p-1 bg-stone-200/70 dark:bg-zinc-800 rounded-lg">
              <button
                type="button"
                onClick={() => setCountryFilter('all')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  countryFilter === 'all'
                    ? 'bg-white dark:bg-zinc-900 text-stone-900 dark:text-zinc-100 shadow-xs'
                    : 'text-stone-600 dark:text-zinc-400'
                }`}
              >
                All ({investments.length})
              </button>
              <button
                type="button"
                onClick={() => setCountryFilter(country)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  countryFilter === country
                    ? 'bg-white dark:bg-zinc-900 text-stone-900 dark:text-zinc-100 shadow-xs'
                    : 'text-stone-600 dark:text-zinc-400'
                }`}
              >
                {countryInfo.name}
              </button>
            </div>
          )}
        </div>

        {visibleAccounts.length === 0 ? (
          <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-10 text-center space-y-2">
            <Landmark className="w-7 h-7 text-stone-300 dark:text-zinc-600 mx-auto" />
            <p className="text-sm font-medium text-stone-800 dark:text-zinc-200">
              No investment accounts yet
            </p>
            <p className="text-xs text-stone-500 dark:text-zinc-400 max-w-md mx-auto">
              Choose an account type for {countryInfo.name} above or click “{t.newInvestmentBtn}”.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {visibleAccounts.map((acc) => {
              const gain = acc.balanceCents - acc.contributedCents;
              const pct =
                acc.contributedCents > 0
                  ? Math.round((gain / acc.contributedCents) * 1000) / 10
                  : 0;
              const accCountryName = COUNTRY_META[acc.country]?.name || acc.country;

              return (
                <div
                  key={acc.id}
                  className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-6 space-y-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs text-stone-500 dark:text-zinc-400 truncate">
                        {accCountryName} · {acc.accountType} · {acc.riskLevel}
                      </p>
                      <h4 className="text-base font-display font-semibold text-stone-900 dark:text-zinc-100 mt-1 truncate">
                        {acc.accountName}
                      </h4>
                      {acc.institution && (
                        <p className="text-xs text-stone-500 dark:text-zinc-400 mt-0.5 truncate">
                          {acc.institution}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        aria-label={`Edit ${acc.accountName}`}
                        onClick={() => onEditAccount(acc)}
                        className="p-1.5 text-stone-400 hover:text-stone-900 dark:hover:text-zinc-100 rounded hover:bg-stone-100 dark:hover:bg-zinc-800 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${acc.accountName}`}
                        onClick={() => onDeleteAccount(acc.id)}
                        className="p-1.5 text-stone-400 hover:text-red-600 rounded hover:bg-stone-100 dark:hover:bg-zinc-800 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4 py-3 border-y border-stone-100 dark:border-zinc-800">
                    <div>
                      <span className="text-[11px] text-stone-500 dark:text-zinc-400 block">
                        Balance
                      </span>
                      <span className="text-lg font-mono tabular-nums font-semibold text-stone-900 dark:text-zinc-100">
                        {formatMoney(acc.balanceCents, currency)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[11px] text-stone-500 dark:text-zinc-400 block">
                        Contributed / Return
                      </span>
                      <span className="text-sm font-mono tabular-nums font-semibold text-stone-700 dark:text-zinc-300 block">
                        {formatMoney(acc.contributedCents, currency, true)}
                      </span>
                      <span
                        className={`text-xs font-mono tabular-nums ${
                          gain >= 0
                            ? 'text-emerald-800 dark:text-emerald-400'
                            : 'text-red-600 dark:text-red-400'
                        }`}
                      >
                        {gain >= 0 ? '+' : ''}
                        {formatMoney(gain, currency, true)} ({pct >= 0 ? '+' : ''}
                        {pct}%)
                      </span>
                    </div>
                  </div>

                  {acc.notes && (
                    <p className="text-xs text-stone-600 dark:text-zinc-400 leading-relaxed">
                      {acc.notes}
                    </p>
                  )}

                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs font-mono tabular-nums text-stone-500 dark:text-zinc-400">
                      {formatMoney(acc.monthlyAutoCents, currency, true)} / mo planned
                    </span>
                    <button
                      type="button"
                      onClick={() => onContributeAccount(acc)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-stone-900 dark:bg-emerald-700 hover:bg-stone-800 dark:hover:bg-emerald-600 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <TrendingUp className="w-3.5 h-3.5" />
                      Add contribution
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
