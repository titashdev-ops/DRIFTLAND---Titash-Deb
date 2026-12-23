import { ArrowUpRight } from 'lucide-react';
import { MagneticCta } from './MagneticCta';

interface StickyMiniCtaProps {
  visible: boolean;
  onStartProject: () => void;
}

/**
 * Sticky mini-CTA appearing after Act II and persisting through Credits.
 * Clears the right-edge desktop AltitudeRail and mobile bottom nav bar.
 */
export function StickyMiniCta({ visible, onStartProject }: StickyMiniCtaProps) {
  return (
    <div
      data-testid="sticky-mini-cta-wrap"
      data-visible={visible ? 'true' : 'false'}
      aria-hidden={!visible}
      className={`fixed bottom-16 right-4 z-30 transition-all duration-300 md:bottom-6 md:right-20 ${
        visible
          ? 'pointer-events-auto translate-y-0 opacity-100'
          : 'pointer-events-none translate-y-4 opacity-0'
      }`}
    >
      <MagneticCta>
        <button
          type="button"
          tabIndex={visible ? 0 : -1}
          onClick={onStartProject}
          data-testid="sticky-mini-cta"
          data-motion-tier="micro"
          aria-label="Start a project — open 3-field brief"
          className="motion-press inline-flex min-h-[42px] items-center gap-1.5 whitespace-nowrap rounded-full bg-[#FF7A59] px-4 py-2 text-xs font-semibold text-[#23283B] shadow-[0_10px_28px_-10px_rgba(35,40,59,0.42)] ring-1 ring-[#23283B]/14 hover:bg-[#f26846] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23283B] sm:px-5 sm:text-sm"
        >
          <span>Start a project</span>
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </MagneticCta>
    </div>
  );
}
