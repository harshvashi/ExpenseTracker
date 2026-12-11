import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  isQuotaError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    isQuotaError: false,
  };

  public static getDerivedStateFromError(error: Error): State {
    let rawMessage = error.message || '';
    try {
      const parsed = JSON.parse(rawMessage);
      if (parsed && typeof parsed === 'object' && 'error' in parsed) {
        rawMessage = String(parsed.error);
      }
    } catch {
      // Plain error message
    }

    const isQuotaError = rawMessage.toLowerCase().includes('quota exceeded');
    return {
      hasError: true,
      isQuotaError,
    };
  }

  public componentDidCatch(error: Error, _errorInfo: ErrorInfo) {
    console.error('LedgerLoop boundary caught error:', error.name || 'Error');
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F6F5F1] dark:bg-[#111214] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-8">
            <div className="flex items-center gap-3 text-red-700 dark:text-red-400 mb-4">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <h1 className="text-lg font-display font-semibold text-stone-900 dark:text-zinc-100">
                {this.state.isQuotaError ? 'Daily Service Limit Reached' : 'Something went wrong'}
              </h1>
            </div>
            <p className="text-sm text-stone-600 dark:text-zinc-400 leading-relaxed mb-6">
              {this.state.isQuotaError
                ? 'Your account reached its daily database quota. Access resets automatically at midnight Pacific Time.'
                : 'We could not complete that action right now. Please reload the page and try again.'}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-stone-900 dark:bg-emerald-700 rounded-lg hover:bg-stone-800 dark:hover:bg-emerald-600 transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Reload
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
