import { useState } from 'react';
import { sendEmailVerification, signOut, type User } from 'firebase/auth';
import { CheckCircle2, LogOut, MailCheck, RefreshCw } from 'lucide-react';
import { auth } from '../firebase/config';
import { BrandMark } from './BrandMark';

interface EmailVerificationGateProps {
  user: User;
  onVerified: () => void;
}

export function EmailVerificationGate({ user, onVerified }: EmailVerificationGateProps) {
  const [checking, setChecking] = useState(false);
  const [resending, setResending] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleCheckVerified() {
    setChecking(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await user.reload();
      await user.getIdToken(true);
      if (auth.currentUser?.emailVerified) {
        onVerified();
      } else {
        setErrorMsg('Email is not verified yet. Please click the link we sent to your inbox, then tap again.');
      }
    } catch {
      setErrorMsg('Could not check verification status right now. Please try again.');
    } finally {
      setChecking(false);
    }
  }

  async function handleResend() {
    setResending(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await sendEmailVerification(user);
      setStatusMsg('Verification email resent. Check your inbox and spam folder.');
    } catch {
      setErrorMsg('Please wait a minute before requesting another verification email.');
    } finally {
      setResending(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F6F5F1] dark:bg-[#111214] text-stone-900 dark:text-zinc-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-2xl p-6 sm:p-7 space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <BrandMark className="w-6 h-6" />
            <span className="text-base font-display font-bold tracking-tight">LedgerLoop</span>
          </div>
          <button
            type="button"
            onClick={() => signOut(auth)}
            className="inline-flex items-center gap-1 text-xs font-medium text-stone-500 hover:text-stone-900 dark:text-zinc-400 dark:hover:text-zinc-100 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign out
          </button>
        </div>

        <div className="p-4 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 flex items-start gap-3">
          <MailCheck className="w-5 h-5 text-emerald-800 dark:text-emerald-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h1 className="text-base font-display font-semibold text-stone-900 dark:text-zinc-100">
              Verify your email to open your ledger
            </h1>
            <p className="text-xs text-stone-600 dark:text-zinc-300 leading-relaxed">
              We sent a confirmation link to{' '}
              <span className="font-semibold text-stone-900 dark:text-zinc-100">{user.email}</span>.
              Verifying protects your personal financial records.
            </p>
          </div>
        </div>

        {statusMsg && (
          <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{statusMsg}</span>
          </div>
        )}

        {errorMsg && (
          <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
            {errorMsg}
          </div>
        )}

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={handleCheckVerified}
            disabled={checking}
            className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-700 dark:hover:bg-emerald-600 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
          >
            {checking ? 'Checking verification...' : "I've verified my email — Continue"}
          </button>

          <button
            type="button"
            onClick={handleResend}
            disabled={resending}
            className="w-full py-2.5 px-4 text-xs font-medium text-stone-700 dark:text-zinc-200 border border-stone-200 dark:border-zinc-700 rounded-lg hover:bg-stone-50 dark:hover:bg-zinc-800 inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${resending ? 'animate-spin' : ''}`} />
            {resending ? 'Sending...' : 'Resend verification email'}
          </button>
        </div>
      </div>
    </div>
  );
}
