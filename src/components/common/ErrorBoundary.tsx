import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Button, Card } from '@/src/components/ui';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected application error occurred.',
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('Application ErrorBoundary caught:', error, errorInfo);
  }

  private handleReset = (): void => {
    this.setState({ hasError: false, message: '' });
  };

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
          <Card className="w-full max-w-md" padding="lg">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-red-50 text-red-600">
                <AlertTriangle className="h-5 w-5" strokeWidth={1.75} />
              </div>
              <div className="min-w-0 flex-1">
                <h1 className="text-base font-semibold text-slate-900">Something went wrong</h1>
                <p className="mt-1 text-sm text-slate-600">
                  A data or permission error interrupted this view. Please try reloading.
                </p>
                <p className="mt-2 break-words rounded-lg bg-slate-50 p-2.5 font-mono text-xs text-slate-700">
                  {this.state.message}
                </p>
                <div className="mt-4 flex gap-2">
                  <Button onClick={this.handleReset}>Try Again</Button>
                  <Button variant="secondary" onClick={() => window.location.assign('/login')}>
                    Go to Login
                  </Button>
                </div>
              </div>
            </div>
          </Card>
        </div>
      );
    }
    return this.props.children;
  }
}
