import { useMemo, useState } from 'react';
import { Globe2, Landmark, Pencil, Plus, ShieldCheck, Trash2, TrendingUp } from 'lucide-react';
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
      {/* Header & Country Selector */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-1">
          <h2 className="text-lg font-display font-bold text-slate-900 dark:text-slate-100">
            {t.investmentsTitle}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {t.investmentsSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
            <Globe2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span className="whitespace-nowrap">{t.countryLabel}:</span>
            <select
              value={country}
              onChange={(e) => onChangeCountry(e.target.value as CountryCode)}
              className="px-3 py-2 text-xs font-semibold border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-600"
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
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {t.newInvestmentBtn}
          </button>
        </div>
      </section>

      {/* Portfolio Summary KPIs */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{t.totalPortfolio}</p>
          <p className="text-2xl font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 mt-2">
            {formatMoney(stats.totalBalance, currency)}
          </p>
          <p
            className={`text-xs font-mono tabular-nums mt-2 ${
              stats.gainCents >= 0
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-red-600 dark:text-red-400'
            }`}
          >
            {stats.gainCents >= 0 ? '+' : ''}
            {formatMoney(stats.gainCents, currency)} ({stats.gainPct >= 0 ? '+' : ''}
            {stats.gainPct}%)
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{t.totalInvested}</p>
          <p className="text-2xl font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 mt-2">
            {formatMoney(stats.totalContributed, currency)}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
            Across {investments.length} {investments.length === 1 ? 'account' : 'accounts'}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{t.monthlyAutoInvest}</p>
          <p className="text-2xl font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400 mt-2">
            {formatMoney(stats.monthlyAuto, currency)}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
            Planned monthly contributions
          </p>
        </div>
      </section>

      {/* Recommended Country-Specific Account Templates */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-display font-semibold text-slate-900 dark:text-slate-100">
              {t.recommendedAccountsTitle} {countryInfo.name}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Click any account type below to quickly add it to your portfolio tracker.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs text-emerald-700 dark:text-emerald-400 font-medium">
            <ShieldCheck className="w-4 h-4" />
            Country-tailored accounts
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {countryInfo.accounts.map((opt) => (
            <button
              key={opt.type}
              type="button"
              onClick={() => onAddAccount(opt.type)}
              className="text-left p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 hover:border-emerald-500 dark:hover:border-emerald-500 transition-colors cursor-pointer group"
            >
              <div className="flex items-start justify-between gap-3">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 group-hover:text-emerald-700 dark:group-hover:text-emerald-400">
                  {opt.type}
                </p>
                <Plus className="w-4 h-4 text-slate-400 group-hover:text-emerald-600 shrink-0 mt-0.5" />
              </div>
              <p className="text-xs text-emerald-700 dark:text-emerald-400 mt-1.5 font-medium">
                {opt.taxBenefit}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {opt.typicalUse}
              </p>
            </button>
          ))}
        </div>
      </section>

      {/* User's Created Investment Accounts */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-base font-display font-semibold text-slate-900 dark:text-slate-100">
            Your Investment Accounts
          </h3>
          {investments.length > 0 && (
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
              <button
                type="button"
                onClick={() => setCountryFilter('all')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  countryFilter === 'all'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                All ({investments.length})
              </button>
              <button
                type="button"
                onClick={() => setCountryFilter(country)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  countryFilter === country
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {countryInfo.name}
              </button>
            </div>
          )}
        </div>

        {visibleAccounts.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-2">
            <Landmark className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
            <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
              No investment accounts added yet
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              Select a recommended account type for {countryInfo.name} above or click “{t.newInvestmentBtn}” to start tracking your investments.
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
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {accCountryName} · {acc.accountType} · {acc.riskLevel}
                      </p>
                      <h4 className="text-base font-display font-semibold text-slate-900 dark:text-slate-100 mt-1 truncate">
                        {acc.accountName}
                      </h4>
                      {acc.institution && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                          {acc.institution}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        aria-label={`Edit ${acc.accountName}`}
                        onClick={() => onEditAccount(acc)}
                        className="p-1.5 text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${acc.accountName}`}
                        onClick={() => onDeleteAccount(acc.id)}
                        className="p-1.5 text-slate-400 hover:text-red-600 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4 py-3 border-y border-slate-100 dark:border-slate-800">
                    <div>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                        Current Balance
                      </span>
                      <span className="text-lg font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                        {formatMoney(acc.balanceCents, currency)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                        Contributed / Return
                      </span>
                      <span className="text-sm font-mono tabular-nums font-semibold text-slate-700 dark:text-slate-300 block">
                        {formatMoney(acc.contributedCents, currency, true)}
                      </span>
                      <span
                        className={`text-xs font-mono tabular-nums ${
                          gain >= 0
                            ? 'text-emerald-700 dark:text-emerald-400'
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
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      {acc.notes}
                    </p>
                  )}

                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      Auto-invest: {formatMoney(acc.monthlyAutoCents, currency, true)}/mo
                    </span>
                    <button
                      type="button"
                      onClick={() => onContributeAccount(acc)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 dark:bg-emerald-700 hover:bg-slate-800 dark:hover:bg-emerald-600 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <TrendingUp className="w-3.5 h-3.5" />
                      + Add Contribution (+25 XP)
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
