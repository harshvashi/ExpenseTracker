import { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { ArrowRight, CheckCircle2, Flame, ShieldCheck, Trophy } from 'lucide-react';
import { auth, googleProvider } from '../firebase/config';

export function AuthScreen() {
  const [signingIn, setSigningIn] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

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
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="w-full max-w-6xl mx-auto px-6 py-5 flex items-center justify-between gap-8 border-b border-slate-200/80">
        <span className="text-lg font-display font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
          LedgerLoop
        </span>
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
          <a href="#ledger" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
            Expense Ledger
          </a>
          <a href="#habits" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
            Daily Habits
          </a>
          <a href="#milestones" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
            Milestone Rewards
          </a>
          <a href="#digests" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
            Weekly Digests
          </a>
        </nav>
        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={signingIn}
          className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
        >
          {signingIn ? 'Connecting...' : 'Sign In'}
        </button>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-6 py-10 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
          <p className="text-xs font-medium text-emerald-700 tracking-tight">
            Private Financial Ledger · Habit Consistency Engine
          </p>
          <h1 className="text-3xl sm:text-4xl lg:text-[2.75rem] font-display font-bold tracking-tight text-slate-900 leading-[1.12] [text-wrap:balance]">
            Turn daily expense tracking into a rewarding habit.
          </h1>
          <p className="text-base text-slate-600 leading-relaxed max-w-xl">
            Every receipt logged builds your daily streak. Every no-spend habit sweeps real savings into your milestone vaults—unlocking XP levels, achievement medals, and weekly financial digests.
          </p>

          <div className="space-y-3 pt-1" id="ledger">
            <div className="flex items-start gap-3">
              <Flame className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <p className="text-sm text-slate-700">
                <span className="font-semibold text-slate-900">Streak Freezes &amp; Daily Check-Ins:</span> Stay consistent with automatic streak protection and XP multipliers.
              </p>
            </div>
            <div className="flex items-start gap-3" id="habits">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <p className="text-sm text-slate-700">
                <span className="font-semibold text-slate-900">Habit-to-Goal Sweeps:</span> Link daily money habits directly to savings goals to see every skipped impulse build real progress.
              </p>
            </div>
            <div className="flex items-start gap-3" id="milestones">
              <Trophy className="w-5 h-5 text-slate-800 shrink-0 mt-0.5" />
              <p className="text-sm text-slate-700">
                <span className="font-semibold text-slate-900">Gamified Milestone Rewards:</span> Unlock custom rewards, 12 achievement badges, and weekly pacing reports.
              </p>
            </div>
          </div>

          {error && (
            <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          <div className="pt-2 flex flex-wrap items-center gap-4" id="digests">
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={signingIn}
              className="inline-flex items-center gap-2.5 px-5 py-3 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
            >
              <span>{signingIn ? 'Opening Google Sign-In...' : 'Continue with Google'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
              <ShieldCheck className="w-4 h-4 text-emerald-700" />
              Encrypted &amp; strictly isolated per user account
            </span>
          </div>
        </div>

        <div className="lg:col-span-6 flex">
          <div className="w-full rounded-xl border border-slate-200 bg-white overflow-hidden flex flex-col">
            {!imgFailed ? (
              <img
                src="/src/assets/images/auth_ledger_hero_1797002353564.jpg"
                alt="Editorial financial journal and brushed brass pen on travertine desk"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-72 lg:h-full object-cover"
              />
            ) : (
              <div className="w-full h-72 lg:h-full bg-slate-100 flex flex-col items-center justify-center p-8 text-center">
                <Trophy className="w-10 h-10 text-emerald-700 mb-3" />
                <p className="text-sm font-semibold text-slate-800">LedgerLoop Workspace</p>
                <p className="text-xs text-slate-500 mt-1">Expenses · Habits · Milestones</p>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
