import { Component, type ErrorInfo, type ReactNode } from 'react';
import { CONTACT_LINKS } from '../data/world';
import { trackFunnelEvent } from '../utils/analytics';

interface RootErrorBoundaryProps {
  children: ReactNode;
}

interface RootErrorBoundaryState {
  hasError: boolean;
}

export class RootErrorBoundary extends Component<
  RootErrorBoundaryProps,
  RootErrorBoundaryState
> {
  state: RootErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): RootErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, _info: ErrorInfo): void {
    trackFunnelEvent('error_boundary', {
      component: 'RootErrorBoundary',
      message: error.message.slice(0, 120),
    });
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          data-testid="root-error-fallback"
          className="flex min-h-screen items-center justify-center px-6 py-16 text-[#23283B]"
          style={{
            background:
              'linear-gradient(180deg, #EAF2FF 0%, #F6E7F2 50%, #FFE9D6 100%)',
          }}
        >
          <div className="max-w-md rounded-[28px] bg-[#FBFAF7]/92 p-8 text-center shadow-sm ring-1 ring-[#23283B]/10">
            <p className="font-mono-label text-[11px] tracking-[0.14em] text-[#23283B]/72">
              DRIFTLANDS · Static view
            </p>
            <h1 className="font-display mt-3 text-2xl font-bold tracking-[-0.025em] text-[#23283B]">
              Titash Deb
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#23283B]/80">
              A rendering error interrupted this session. Reload the page or write directly by email.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex min-h-[42px] items-center justify-center rounded-full bg-[#23283B] px-5 py-2 text-xs font-semibold text-[#FBFAF7] hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23283B]"
              >
                Reload page
              </button>
              <a
                href={`mailto:${CONTACT_LINKS.email}`}
                className="inline-flex min-h-[42px] items-center justify-center rounded-full bg-[#FF7A59] px-5 py-2 text-xs font-semibold text-[#23283B] hover:bg-[#f26846] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23283B]"
              >
                {CONTACT_LINKS.email}
              </a>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
