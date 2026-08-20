import { Component } from 'react';

/**
 * Catches render-time crashes.
 *
 * Without this, one thrown error in any component unmounts the whole tree and
 * the user is left staring at a blank white page with no explanation.
 *
 * Must be a class — React has no hook equivalent for componentDidCatch.
 */
export default class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('Render error:', error, info.componentStack);
    // Wire up Sentry or similar here if the project ever needs it.
  }

  render() {
    if (!this.state.error) return this.props.children;

    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <div className="card max-w-md text-center">
          <h1 className="mb-2 text-2xl">Something went wrong</h1>
          <p className="mb-6 text-sm text-slate-600 dark:text-slate-400">
            The page hit an unexpected error. Reloading usually fixes it.
          </p>

          {import.meta.env.DEV && (
            <pre className="mb-6 max-h-40 overflow-auto rounded-lg bg-slate-100 p-3 text-left text-xs text-danger-500 dark:bg-white/5">
              {this.state.error.message}
            </pre>
          )}

          <button type="button" onClick={() => window.location.reload()} className="btn-primary">
            Reload page
          </button>
        </div>
      </div>
    );
  }
}
