import { useState, type FormEvent } from 'react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth';
import { ArrowRight, Globe2, KeyRound, Lock, Mail, Moon, Smartphone, Sun } from 'lucide-react';
import { auth, googleProvider } from '../firebase/config';
import { getTranslations } from '../i18n/translations';
import { setUserPin } from '../security/pinAndSession';
import { LANGUAGE_META, type LanguageCode, type ThemeMode } from '../types/ledger';
import { EmailSignInSchema, EmailSignUpSchema, PinCodeSchema } from '../validation/schemas';
import { BrandMark } from './BrandMark';

interface AuthScreenProps {
  language: LanguageCode;
  theme: ThemeMode;
  sessionExpiredNotice?: boolean;
  canInstallApp?: boolean;
  onTriggerInstallApp?: () => void;
  onChangeLanguage: (lang: LanguageCode) => void;
  onToggleTheme: () => void;
  onAuthComplete?: () => void;
}

type AuthMode = 'signin' | 'signup';

function mapFirebaseAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err && 'code' in err
      ? String((err as { code: unknown }).code)
      : '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password. Please check your details and try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in instead.';
    case 'auth/weak-password':
      return 'Use a stronger password with at least 8 characters, letters, and numbers.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not enabled in Firebase Authentication yet. Enable the Email/Password provider in Firebase Console or continue with Google.';
    case 'auth/invalid-email':
      return 'Enter a valid email address.';
    default:
      return 'Unable to sign in right now. Please try again.';
  }
}

export function AuthScreen({
  language,
  theme,
  sessionExpiredNotice = false,
  canInstallApp = false,
  onTriggerInstallApp,
  onChangeLanguage,
  onToggleTheme,
  onAuthComplete,
}: AuthScreenProps) {
  const [authMode, setAuthMode] = useState<AuthMode>('signin');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [quickPin, setQuickPin] = useState('');
  const [signingIn, setSigningIn] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(
    sessionExpiredNotice
      ? 'Your session timed out due to inactivity. Please sign in again to continue.'
      : null,
  );
  const [imgFailed, setImgFailed] = useState(false);
  const t = getTranslations(language);

  async function handleGoogleSignIn() {
    setSigningIn(true);
    setError(null);
    setNotice(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (quickPin.trim().length > 0 && cred.user?.uid) {
        const pinCheck = PinCodeSchema.safeParse(quickPin.trim());
        if (pinCheck.success) {
          await setUserPin(cred.user.uid, pinCheck.data);
        }
      }
      onAuthComplete?.();
    } catch (err) {
      const code =
        typeof err === 'object' && err && 'code' in err
          ? String((err as { code: unknown }).code)
          : '';
      if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
        setError('Could not complete Google sign-in. Please try again.');
      }
    } finally {
      setSigningIn(false);
    }
  }

  async function handleEmailSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (quickPin.trim().length > 0) {
      const pinValid = PinCodeSchema.safeParse(quickPin.trim());
      if (!pinValid.success) {
        setError(pinValid.error.issues[0]?.message || 'PIN must be 4 to 6 digits.');
        return;
      }
    }

    if (authMode === 'signup') {
      const validated = EmailSignUpSchema.safeParse({ displayName, email, password });
      if (!validated.success) {
        setError(validated.error.issues[0]?.message || 'Please check your registration details.');
        return;
      }

      setSigningIn(true);
      try {
        const cred = await createUserWithEmailAndPassword(
          auth,
          validated.data.email,
          validated.data.password,
        );
        await updateProfile(cred.user, { displayName: validated.data.displayName });
        if (quickPin.trim().length > 0) {
          await setUserPin(cred.user.uid, quickPin.trim());
        }
        try {
          await sendEmailVerification(cred.user);
        } catch {
          // Verification screen also exposes resend button
        }
        onAuthComplete?.();
      } catch (err) {
        setError(mapFirebaseAuthError(err));
      } finally {
        setSigningIn(false);
      }
      return;
    }

    const validated = EmailSignInSchema.safeParse({ email, password });
    if (!validated.success) {
      setError(validated.error.issues[0]?.message || 'Enter a valid email and password.');
      return;
    }

    setSigningIn(true);
    try {
      const cred = await signInWithEmailAndPassword(
        auth,
        validated.data.email,
        validated.data.password,
      );
      if (quickPin.trim().length > 0 && cred.user?.uid) {
        await setUserPin(cred.user.uid, quickPin.trim());
      }
      onAuthComplete?.();
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setSigningIn(false);
    }
  }

  async function handleForgotPassword() {
    setError(null);
    setNotice(null);
    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError('Enter your email address first, then click Forgot password.');
      return;
    }
    setSigningIn(true);
    try {
      await sendPasswordResetEmail(auth, trimmedEmail);
      setNotice(`If an account exists for ${trimmedEmail}, a password reset link has been sent.`);
    } catch {
      setNotice(`If an account exists for ${trimmedEmail}, a password reset link has been sent.`);
    } finally {
      setSigningIn(false);
    }
  }

  const inputCls =
    'w-full px-3.5 py-2.5 text-sm bg-[#FAF9F6] dark:bg-zinc-800 text-stone-900 dark:text-zinc-100 border border-stone-200 dark:border-zinc-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700/25 focus:border-emerald-700';

  return (
    <div className="min-h-screen bg-[#F6F5F1] dark:bg-[#111214] text-stone-900 dark:text-zinc-100 flex flex-col transition-colors">
      <header className="w-full max-w-6xl mx-auto px-4 sm:px-6 py-4 sm:py-5 flex items-center justify-between gap-4 border-b border-stone-200/90 dark:border-zinc-800">
        <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
          <BrandMark className="w-6 h-6" />
          <span className="text-lg font-display font-bold tracking-tight text-stone-900 dark:text-zinc-100">
            {t.appName}
          </span>
        </div>

        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-stone-600 dark:text-zinc-400">
          <a href="#daily-rhythm" className="hover:text-stone-900 dark:hover:text-zinc-100 transition-colors whitespace-nowrap shrink-0">
            Daily Rhythm
          </a>
          <a href="#habits" className="hover:text-stone-900 dark:hover:text-zinc-100 transition-colors whitespace-nowrap shrink-0">
            Habits
          </a>
          <a href="#investments" className="hover:text-stone-900 dark:hover:text-zinc-100 transition-colors whitespace-nowrap shrink-0">
            Investments
          </a>
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          {canInstallApp && onTriggerInstallApp && (
            <button
              type="button"
              onClick={onTriggerInstallApp}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/40 rounded-lg hover:bg-emerald-100/70 cursor-pointer whitespace-nowrap"
            >
              <Smartphone className="w-3.5 h-3.5" />
              Install App
            </button>
          )}

          <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-stone-300/80 dark:border-zinc-700 bg-white dark:bg-zinc-900">
            <Globe2 className="w-3.5 h-3.5 text-stone-500 dark:text-zinc-400" />
            <select
              aria-label={t.languageLabel}
              value={language}
              onChange={(e) => onChangeLanguage(e.target.value as LanguageCode)}
              className="text-xs font-medium bg-transparent text-stone-800 dark:text-zinc-200 focus:outline-none cursor-pointer"
            >
              {(Object.keys(LANGUAGE_META) as LanguageCode[]).map((code) => (
                <option key={code} value={code} className="bg-white dark:bg-zinc-900">
                  {LANGUAGE_META[code].label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? t.lightMode : t.darkMode}
            className="p-2 rounded-lg border border-stone-300/80 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-stone-600 dark:text-zinc-300 hover:text-stone-900 dark:hover:text-zinc-100 cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-8 lg:py-12 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Left Column: Product Overview + Visual Card */}
        <div className="lg:col-span-6 space-y-6">
          <div className="space-y-4">
            <h1 className="text-3xl sm:text-5xl font-display font-bold tracking-tight text-stone-900 dark:text-zinc-100 leading-[1.08] [text-wrap:balance]">
              Calm clarity for daily spending, habits, and long-term wealth.
            </h1>
            <p className="text-sm sm:text-base text-stone-600 dark:text-zinc-400 leading-relaxed max-w-lg">
              Install LedgerLoop on your phone for one-tap access, unlock with a quick PIN, and track expenses, routines, and country-tailored investments anywhere.
            </p>
          </div>

          <div className="divide-y divide-stone-200 dark:divide-zinc-800 border-y border-stone-200 dark:border-zinc-800">
            <div className="py-3 flex items-baseline justify-between gap-4" id="daily-rhythm">
              <span className="text-xs font-mono text-stone-400 dark:text-zinc-500">01</span>
              <div className="flex-1">
                <p className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
                  Phone app experience + Quick PIN unlock
                </p>
                <p className="text-xs text-stone-600 dark:text-zinc-400 mt-0.5">
                  Stay signed in on your device, unlock with a 4–6 digit PIN, and auto-logout when idle.
                </p>
              </div>
            </div>
            <div className="py-3 flex items-baseline justify-between gap-4" id="habits">
              <span className="text-xs font-mono text-stone-400 dark:text-zinc-500">02</span>
              <div className="flex-1">
                <p className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
                  Money, personal &amp; fitness routines
                </p>
                <p className="text-xs text-stone-600 dark:text-zinc-400 mt-0.5">
                  Log expenses 3 times daily, keep unbroken streaks, and fund reward jars.
                </p>
              </div>
            </div>
            <div className="py-3 flex items-baseline justify-between gap-4" id="investments">
              <span className="text-xs font-mono text-stone-400 dark:text-zinc-500">03</span>
              <div className="flex-1">
                <p className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
                  Country-specific investment accounts
                </p>
                <p className="text-xs text-stone-600 dark:text-zinc-400 mt-0.5">
                  401(k), Roth IRA, PPF/NPS, ISA, TFSA, Super, ETF Sparplan, NISA, CPF, and more.
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden relative h-48 sm:h-56">
            {!imgFailed ? (
              <img
                src="/src/assets/images/auth_ledger_hero_1797002353564.jpg"
                alt="Minimalist paper financial journal and brass pen on natural stone desk"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-stone-100 dark:bg-zinc-900 flex flex-col items-center justify-center p-6 text-center">
                <BrandMark className="w-8 h-8 mb-2" />
                <p className="text-sm font-semibold">LedgerLoop</p>
              </div>
            )}
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/35 to-transparent p-4 text-white">
              <p className="text-[11px] font-mono text-white/80">
                Android Home-Screen Widget ready · 6 languages · Light &amp; Dark
              </p>
            </div>
          </div>
        </div>

        {/* Right Column: Email + Google Sign-In / Sign-Up Card */}
        <div className="lg:col-span-6">
          <div className="w-full max-w-md lg:ml-auto bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-2xl p-6 sm:p-7 space-y-5">
            <div className="grid grid-cols-2 gap-1 p-1 bg-stone-100 dark:bg-zinc-800 rounded-lg">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('signin');
                  setError(null);
                }}
                className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  authMode === 'signin'
                    ? 'bg-white dark:bg-zinc-900 text-stone-900 dark:text-zinc-100 shadow-xs'
                    : 'text-stone-600 dark:text-zinc-400'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('signup');
                  setError(null);
                }}
                className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  authMode === 'signup'
                    ? 'bg-white dark:bg-zinc-900 text-stone-900 dark:text-zinc-100 shadow-xs'
                    : 'text-stone-600 dark:text-zinc-400'
                }`}
              >
                Create Account
              </button>
            </div>

            {notice && (
              <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300">
                {notice}
              </div>
            )}

            {error && (
              <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
                {error}
              </div>
            )}

            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={signingIn}
              className="w-full inline-flex items-center justify-center gap-2.5 px-4 py-3 text-sm font-semibold text-white bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-700 dark:hover:bg-emerald-600 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
            >
              <span>{signingIn ? 'Connecting...' : t.authContinueGoogle}</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t border-stone-200 dark:border-zinc-800" />
              <span className="shrink mx-3 text-[11px] font-medium text-stone-400 dark:text-zinc-500">
                or use email
              </span>
              <div className="flex-grow border-t border-stone-200 dark:border-zinc-800" />
            </div>

            <form onSubmit={handleEmailSubmit} className="space-y-3.5">
              {authMode === 'signup' && (
                <div>
                  <label htmlFor="auth-name" className="block text-xs font-medium text-stone-700 dark:text-zinc-300 mb-1">
                    Your Name
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    required
                    maxLength={80}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Alex Morgan"
                    className={inputCls}
                  />
                </div>
              )}

              <div>
                <label htmlFor="auth-email" className="block text-xs font-medium text-stone-700 dark:text-zinc-300 mb-1">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-email"
                    type="email"
                    required
                    autoComplete="email"
                    maxLength={160}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className={`${inputCls} pl-9`}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="auth-password" className="block text-xs font-medium text-stone-700 dark:text-zinc-300">
                    Password
                  </label>
                  {authMode === 'signin' && (
                    <button
                      type="button"
                      onClick={handleForgotPassword}
                      className="text-[11px] font-medium text-emerald-800 dark:text-emerald-400 hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <input
                  id="auth-password"
                  type="password"
                  required
                  autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'}
                  maxLength={128}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={authMode === 'signup' ? '8+ chars with letters & numbers' : 'Enter your password'}
                  className={inputCls}
                />
              </div>

              <div>
                <label htmlFor="auth-pin" className="flex items-center justify-between text-xs font-medium text-stone-700 dark:text-zinc-300 mb-1">
                  <span className="inline-flex items-center gap-1">
                    <KeyRound className="w-3.5 h-3.5 text-stone-400" />
                    Quick Unlock PIN (optional)
                  </span>
                  <span className="text-[11px] text-stone-400">4–6 digits</span>
                </label>
                <input
                  id="auth-pin"
                  type="password"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={6}
                  value={quickPin}
                  onChange={(e) => setQuickPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="Set a PIN to unlock faster on this phone"
                  className={`${inputCls} font-mono`}
                />
              </div>

              <button
                type="submit"
                disabled={signingIn}
                className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-stone-900 hover:bg-stone-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white rounded-lg transition-colors cursor-pointer disabled:opacity-60"
              >
                {signingIn
                  ? 'Please wait...'
                  : authMode === 'signup'
                    ? 'Create Account with Email'
                    : 'Sign In with Email'}
              </button>
            </form>

            <div className="pt-2 border-t border-stone-100 dark:border-zinc-800 flex items-center justify-between text-[11px] text-stone-500 dark:text-zinc-400">
              <span className="inline-flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5" />
                Auto-logout &amp; device PIN supported
              </span>
              {canInstallApp && onTriggerInstallApp && (
                <button
                  type="button"
                  onClick={onTriggerInstallApp}
                  className="font-medium text-emerald-800 dark:text-emerald-400 hover:underline cursor-pointer sm:hidden"
                >
                  Install App
                </button>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
