import { useEffect, useState, type FormEvent } from 'react';
import { Delete, KeyRound, Lock, LogOut, ShieldAlert } from 'lucide-react';
import { getPinLockoutRemainingSec, verifyUserPin } from '../security/pinAndSession';
import { BrandMark } from './BrandMark';

interface PinLockScreenProps {
  uid: string;
  displayName: string;
  email: string;
  onUnlock: () => void;
  onSwitchAccount: () => Promise<void>;
}

const KEYPAD_DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

export function PinLockScreen({
  uid,
  displayName,
  email,
  onUnlock,
  onSwitchAccount,
}: PinLockScreenProps) {
  const [pin, setPin] = useState('');
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lockoutSec, setLockoutSec] = useState(() => getPinLockoutRemainingSec(uid));

  useEffect(() => {
    if (lockoutSec <= 0) return;
    const timer = window.setInterval(() => {
      const remaining = getPinLockoutRemainingSec(uid);
      setLockoutSec(remaining);
      if (remaining === 0) {
        setError(null);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [lockoutSec, uid]);

  async function attemptUnlock(candidatePin: string) {
    if (checking || lockoutSec > 0) return;
    if (candidatePin.length < 4) {
      setError('Enter your 4 to 6 digit PIN.');
      return;
    }
    setChecking(true);
    setError(null);
    try {
      const res = await verifyUserPin(uid, candidatePin);
      if (res.ok) {
        setPin('');
        onUnlock();
      } else {
        setPin('');
        if (res.lockoutSeconds > 0) {
          setLockoutSec(res.lockoutSeconds);
        }
        setError(res.message || 'Incorrect PIN.');
      }
    } finally {
      setChecking(false);
    }
  }

  function handleDigitPress(digit: string) {
    if (checking || lockoutSec > 0 || pin.length >= 6) return;
    setError(null);
    const next = `${pin}${digit}`;
    setPin(next);
  }

  function handleBackspace() {
    if (checking || pin.length === 0) return;
    setPin((prev) => prev.slice(0, -1));
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void attemptUnlock(pin);
  }

  return (
    <div className="min-h-screen bg-[#F6F5F1] dark:bg-[#111214] text-stone-900 dark:text-zinc-100 flex items-center justify-center p-4 transition-colors">
      <div className="w-full max-w-sm bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-2xl p-6 sm:p-7 space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <BrandMark className="w-6 h-6" />
            <span className="text-base font-display font-bold tracking-tight">LedgerLoop</span>
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] font-mono text-emerald-800 dark:text-emerald-400">
            <Lock className="w-3 h-3" />
            PIN Lock
          </span>
        </div>

        <div className="space-y-1">
          <h1 className="text-xl font-display font-bold tracking-tight">
            Welcome back, {displayName.split(' ')[0] || 'there'}
          </h1>
          <p className="text-xs text-stone-500 dark:text-zinc-400 truncate">{email}</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-2.5">
            <label htmlFor="pin-input" className="block text-xs font-medium text-stone-600 dark:text-zinc-400">
              Enter your quick PIN to unlock
            </label>
            <input
              id="pin-input"
              type="password"
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete="one-time-code"
              maxLength={6}
              disabled={lockoutSec > 0 || checking}
              value={pin}
              onChange={(e) => {
                const digitsOnly = e.target.value.replace(/\D/g, '').slice(0, 6);
                setError(null);
                setPin(digitsOnly);
              }}
              placeholder="••••"
              className="w-full px-4 py-3 text-center text-xl tracking-[0.45em] font-mono bg-[#FAF9F6] dark:bg-zinc-800 border border-stone-200 dark:border-zinc-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-700/30 focus:border-emerald-700"
            />
            <div className="flex items-center justify-center gap-2 pt-1">
              {[0, 1, 2, 3, 4, 5].map((idx) => (
                <span
                  key={idx}
                  className={`w-2.5 h-2.5 rounded-full transition-colors ${
                    idx < pin.length
                      ? 'bg-emerald-700 dark:bg-emerald-500'
                      : idx < 4
                        ? 'bg-stone-200 dark:bg-zinc-700'
                        : 'bg-stone-100 dark:bg-zinc-800'
                  }`}
                />
              ))}
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 flex items-start gap-2 text-xs text-red-700 dark:text-red-300">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Tactile Mobile Keypad */}
          <div className="grid grid-cols-3 gap-2.5">
            {KEYPAD_DIGITS.map((digit) => (
              <button
                key={digit}
                type="button"
                disabled={lockoutSec > 0 || checking}
                onClick={() => handleDigitPress(digit)}
                className="py-3 text-lg font-mono font-semibold rounded-xl border border-stone-200 dark:border-zinc-700 bg-[#FAF9F6] dark:bg-zinc-800/70 hover:bg-stone-100 dark:hover:bg-zinc-800 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-50"
              >
                {digit}
              </button>
            ))}
            <button
              type="button"
              disabled={checking || pin.length === 0}
              onClick={handleBackspace}
              aria-label="Backspace digit"
              className="py-3 flex items-center justify-center rounded-xl border border-stone-200 dark:border-zinc-700 bg-[#FAF9F6] dark:bg-zinc-800/70 hover:bg-stone-100 dark:hover:bg-zinc-800 text-stone-600 dark:text-zinc-300 cursor-pointer disabled:opacity-40"
            >
              <Delete className="w-5 h-5" />
            </button>
            <button
              type="button"
              disabled={lockoutSec > 0 || checking}
              onClick={() => handleDigitPress('0')}
              className="py-3 text-lg font-mono font-semibold rounded-xl border border-stone-200 dark:border-zinc-700 bg-[#FAF9F6] dark:bg-zinc-800/70 hover:bg-stone-100 dark:hover:bg-zinc-800 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-50"
            >
              0
            </button>
            <button
              type="submit"
              disabled={lockoutSec > 0 || checking || pin.length < 4}
              className="py-3 text-xs font-semibold rounded-xl bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-700 dark:hover:bg-emerald-600 text-white transition-colors cursor-pointer disabled:opacity-45"
            >
              {checking ? '...' : 'Unlock'}
            </button>
          </div>
        </form>

        <div className="pt-3 border-t border-stone-200 dark:border-zinc-800 flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 text-[11px] text-stone-500 dark:text-zinc-400">
            <KeyRound className="w-3.5 h-3.5" />
            Stored securely on device
          </span>
          <button
            type="button"
            onClick={() => void onSwitchAccount()}
            className="inline-flex items-center gap-1 text-xs font-medium text-stone-700 dark:text-zinc-300 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Use Password / Google
          </button>
        </div>
      </div>
    </div>
  );
}
