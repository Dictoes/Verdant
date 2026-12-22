import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Verdant UI error boundary caught:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          className="app-shell"
          style={{
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.5rem',
          }}
        >
          <div
            className="surface-card stack-sm"
            role="alert"
            style={{ maxWidth: 420, width: '100%', textAlign: 'center', padding: '1.75rem' }}
          >
            <h1 style={{ fontSize: '1.2rem', fontWeight: 700, color: 'var(--ink)' }}>
              Something went wrong
            </h1>
            <p style={{ fontSize: '0.84rem', color: 'var(--ink-muted)', lineHeight: 1.5 }}>
              {this.state.message}
            </p>
            <div style={{ display: 'flex', justifyContent: 'center', paddingTop: '0.4rem' }}>
              <button
                type="button"
                className="btn-pill-cta"
                onClick={() => window.location.reload()}
              >
                Reload Workspace
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
