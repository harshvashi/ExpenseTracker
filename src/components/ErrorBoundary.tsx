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
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8">
            <div className="flex items-center gap-3 text-red-600 dark:text-red-400 mb-4">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
                {this.state.isQuotaError ? 'Daily Service Limit Reached' : 'Something Went Wrong'}
              </h1>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed mb-6">
              {this.state.isQuotaError
                ? 'Your workspace reached its daily database quota. Service resets automatically at midnight Pacific Time.'
                : 'We could not complete that request right now. Please reload the workspace and try again.'}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 dark:bg-emerald-700 rounded-lg hover:bg-slate-800 dark:hover:bg-emerald-600 transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              Reload Workspace
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
