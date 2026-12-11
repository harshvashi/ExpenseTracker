import { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { ArrowRight, CheckCircle2, Flame, Globe2, Landmark, Moon, ShieldCheck, Sun, Trophy } from 'lucide-react';
import { auth, googleProvider } from '../firebase/config';
import { LANGUAGE_META, type LanguageCode, type ThemeMode } from '../types/ledger';
import { getTranslations } from '../i18n/translations';

interface AuthScreenProps {
  language: LanguageCode;
  theme: ThemeMode;
  onChangeLanguage: (lang: LanguageCode) => void;
  onToggleTheme: () => void;
}

export function AuthScreen({
  language,
  theme,
  onChangeLanguage,
  onToggleTheme,
}: AuthScreenProps) {
  const [signingIn, setSigningIn] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);
  const t = getTranslations(language);

  async function handleGoogleSignIn() {
    setSigningIn(true);
    setError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = typeof err === 'object' && err && 'code' in err ? String((err as { code: unknown }).code) : '';
      if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
        setError('Unable to complete Google sign-in right now. Please try again.');
      }
      setSigningIn(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col transition-colors">
      <header className="w-full max-w-6xl mx-auto px-6 py-5 flex items-center justify-between gap-8 border-b border-slate-200/80 dark:border-slate-800">
        <span className="text-lg font-display font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0">
          {t.appName}
        </span>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-400">
          <a href="#ledger" className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap shrink-0">
            Daily Expenses
          </a>
          <a href="#habits" className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap shrink-0">
            Habits &amp; Fitness
          </a>
          <a href="#investments" className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap shrink-0">
            Investments
          </a>
          <a href="#milestones" className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap shrink-0">
            Savings Jars
          </a>
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <Globe2 className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
            <select
              aria-label={t.languageLabel}
              value={language}
              onChange={(e) => onChangeLanguage(e.target.value as LanguageCode)}
              className="text-xs font-medium bg-transparent text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer"
            >
              {(Object.keys(LANGUAGE_META) as LanguageCode[]).map((code) => (
                <option key={code} value={code} className="bg-white dark:bg-slate-900">
                  {LANGUAGE_META[code].label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? t.lightMode : t.darkMode}
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={signingIn}
            className="px-4 py-2 text-xs font-medium text-white bg-slate-900 dark:bg-emerald-700 rounded-lg hover:bg-slate-800 dark:hover:bg-emerald-600 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
          >
            {signingIn ? 'Connecting...' : t.authSignIn}
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-6 py-10 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
          <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400 tracking-tight">
            Friendly Money Tracker · Multi-Pillar Habits · Country Investments
          </p>
          <h1 className="text-3xl sm:text-4xl lg:text-[2.75rem] font-display font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-[1.12] [text-wrap:balance]">
            Make smart spending, daily habits, and investing effortless.
          </h1>
          <p className="text-base text-slate-600 dark:text-slate-400 leading-relaxed max-w-xl">
            Check in morning, afternoon, and evening to log daily expenses, build financial, personal, and fitness habits, grow country-tailored investments, and unlock real rewards.
          </p>

          <div className="space-y-3 pt-1" id="ledger">
            <div className="flex items-start gap-3">
              <Flame className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <p className="text-sm text-slate-700 dark:text-slate-300">
                <span className="font-semibold text-slate-900 dark:text-slate-100">3x Daily Check-Ins &amp; Streaks:</span> Gentle reminders help you log expenses 3 times a day with streak protection.
              </p>
            </div>
            <div className="flex items-start gap-3" id="habits">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <p className="text-sm text-slate-700 dark:text-slate-300">
                <span className="font-semibold text-slate-900 dark:text-slate-100">Money, Personal &amp; Fitness Habits:</span> Track all your daily routines and sweep savings into your Savings Jars.
              </p>
            </div>
            <div className="flex items-start gap-3" id="investments">
              <Landmark className="w-5 h-5 text-slate-800 dark:text-slate-200 shrink-0 mt-0.5" />
              <p className="text-sm text-slate-700 dark:text-slate-300">
                <span className="font-semibold text-slate-900 dark:text-slate-100">Investments by Country:</span> Set up Roth IRA, 401(k), PPF, NPS, ISA, TFSA, or NISA accounts tailored to your region.
              </p>
            </div>
          </div>

          {error && (
            <div className="p-3.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          <div className="pt-2 flex flex-wrap items-center gap-4" id="milestones">
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={signingIn}
              className="inline-flex items-center gap-2.5 px-5 py-3 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
            >
              <span>{signingIn ? 'Opening Google Sign-In...' : t.authContinueGoogle}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <ShieldCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              Private &amp; isolated to your account
            </span>
          </div>
        </div>

        <div className="lg:col-span-6 flex">
          <div className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden flex flex-col">
            {!imgFailed ? (
              <img
                src="/src/assets/images/auth_ledger_hero_1797002353564.jpg"
                alt="Editorial financial journal and brushed brass pen on travertine desk"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-72 lg:h-full object-cover"
              />
            ) : (
              <div className="w-full h-72 lg:h-full bg-slate-100 dark:bg-slate-800 flex flex-col items-center justify-center p-8 text-center">
                <Trophy className="w-10 h-10 text-emerald-700 dark:text-emerald-400 mb-3" />
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">LedgerLoop Workspace</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Expenses · Habits · Investments</p>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
