import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { firestoreDatabaseId, firestoreProjectId } from '../lib/firebase';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
  isQuotaError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
    isQuotaError: false,
  };

  public static getDerivedStateFromError(error: Error): State {
    const raw = error.message || 'Unexpected application error';
    const isQuotaError = raw.includes('Quota exceeded');
    return {
      hasError: true,
      message: raw,
      isQuotaError,
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('ErrorBoundary caught:', error, info);
  }

  public render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const upgradeUrl = `https://console.firebase.google.com/project/${firestoreProjectId}/firestore/databases/${firestoreDatabaseId}/data?openUpgradeDialog=true`;

    return (
      <div className="min-h-screen bg-[#080c12] text-slate-100 flex items-center justify-center p-6">
        <div className="w-full max-w-lg rounded-2xl border border-slate-800 bg-[#0d131d] p-7 space-y-5 shadow-2xl">
          <div className="flex items-center gap-3 text-rose-400">
            <AlertTriangle className="w-7 h-7 shrink-0" />
            <h1 className="text-xl font-display font-extrabold text-white">
              {this.state.isQuotaError ? 'Firestore Daily Quota Reached' : 'Application Error'}
            </h1>
          </div>

          <p className="text-sm text-slate-300 leading-relaxed">
            {this.state.isQuotaError
              ? 'Your Firebase Firestore free-tier daily quota was exceeded. Quota resets tomorrow, or you can upgrade your plan in the Firebase Console.'
              : 'An error occurred while syncing or rendering this screen. Reload to recover cleanly.'}
          </p>

          <pre className="rounded-xl bg-slate-950 border border-slate-800 p-3.5 text-xs font-mono text-rose-300 overflow-x-auto whitespace-pre-wrap break-words max-h-44">
            {this.state.message}
          </pre>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-sm font-bold inline-flex items-center gap-2"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reload Screen</span>
            </button>
            {this.state.isQuotaError && (
              <a
                href={upgradeUrl}
                target="_blank"
                rel="noreferrer"
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-sky-300 text-sm font-semibold inline-flex items-center"
              >
                Open Firebase Console
              </a>
            )}
          </div>
        </div>
      </div>
    );
  }
}
