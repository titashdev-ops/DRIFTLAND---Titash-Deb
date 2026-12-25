import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RotateCcw } from 'lucide-react';
import { trackFunnelEvent } from '../utils/analytics';

interface GameErrorBoundaryProps {
  title: string;
  caption: string;
  children: ReactNode;
}

interface GameErrorBoundaryState {
  hasError: boolean;
}

export class GameErrorBoundary extends Component<GameErrorBoundaryProps, GameErrorBoundaryState> {
  state: GameErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): GameErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, _info: ErrorInfo) {
    trackFunnelEvent('error_boundary', {
      component: `GameErrorBoundary:${this.props.title}`,
      message: error.message.slice(0, 120),
    });
  }

  render() {
    if (this.state.hasError) {
      return (
        <article
          data-testid={`game-fallback-${this.props.title.toLowerCase().replace(/\s+/g, '-')}`}
          className="flex min-h-[420px] flex-col items-center justify-center rounded-[30px] bg-[#FBFAF7]/92 p-8 text-center ring-1 ring-[#23283B]/10"
        >
          <p className="font-mono-label text-[11px] tracking-[0.14em] text-[#23283B]/72">
            Static fallback
          </p>
          <h3 className="font-display mt-3 text-xl font-bold text-[#23283B]">
            {this.props.title}
          </h3>
          <p className="mt-2.5 max-w-[38ch] text-sm leading-relaxed text-[#23283B]/78">
            {this.props.caption}
          </p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false })}
            className="mt-6 inline-flex min-h-[40px] items-center gap-2 rounded-full bg-[#EAF2FF] px-5 py-2 text-xs font-semibold text-[#23283B] ring-1 ring-[#23283B]/12 transition-colors hover:bg-[#dce8fc] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23283B]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Try loading again</span>
          </button>
        </article>
      );
    }

    return this.props.children;
  }
}
