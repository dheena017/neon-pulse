import React from 'react';
import { completeBootLoader } from '../boot';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error): void {
    completeBootLoader(true);
    console.error('Neon Pulse ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full w-full items-center justify-center bg-[#080512] p-6 text-center">
          <div className="w-full max-w-md rounded-2xl border border-fuchsia-950/70 bg-gradient-to-b from-[#170f2b] to-[#0b0717] p-6 shadow-2xl">
            <h1 className="text-xl font-bold text-white">Something went wrong</h1>
            <p className="mt-2 text-sm text-zinc-400">
              Neon Pulse hit an unexpected issue while syncing data. Your local progress is safe.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 min-h-[44px] rounded-xl bg-gradient-to-r from-[#9333ea] to-[#db2777] px-6 py-2.5 text-sm font-bold text-white shadow-[0_4px_16px_rgba(217,70,239,0.4)] hover:from-[#7e22ce] hover:to-[#be185d] cursor-pointer"
            >
              Reload Game
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
