import { usePrefersReducedMotion } from '../utils/usePrefersReducedMotion';
import { WISPS, type WispId } from '../utils/secrets';

interface WispOrbProps {
  wispId: WispId;
  collected: boolean;
  onCollect: (wispId: WispId) => void;
  className?: string;
}

/**
 * Subtle hidden gold orb that shimmers on hover/tap/focus.
 * First activation awards +10 Lumen; subsequent taps gently re-open its whisper.
 */
export function WispOrb({ wispId, collected, onCollect, className = '' }: WispOrbProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const wisp = WISPS.find((w) => w.id === wispId);

  const label = wisp
    ? collected
      ? `Re-read Wisp ${wisp.order}: ${wisp.locationLabel}`
      : `Discover hidden golden wisp in ${wisp.locationLabel}`
    : 'Discover hidden golden wisp';

  return (
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        onCollect(wispId);
      }}
      data-testid={`wisp-orb-${wispId}`}
      data-collected={collected ? 'true' : 'false'}
      data-motion-tier="micro"
      aria-label={label}
      className={`group relative inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-transparent transition-transform duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23283B] ${
        prefersReducedMotion ? '' : 'hover:scale-125 active:scale-90'
      } ${className}`}
    >
      {/* Ambient soft halo */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-1 rounded-full transition-all duration-300 ${
          collected
            ? 'bg-[#F5C86B]/22 opacity-80 group-hover:scale-125 group-hover:bg-[#F5C86B]/40'
            : prefersReducedMotion
            ? 'bg-[#F5C86B]/34 opacity-85 group-hover:scale-125 group-hover:bg-[#F5C86B]/62'
            : 'wisp-shimmer-ring bg-[#F5C86B]/38 group-hover:scale-135 group-hover:bg-[#F5C86B]/68'
        }`}
      />
      {/* Core golden orb */}
      <span
        aria-hidden="true"
        className={`relative block rounded-full transition-all duration-300 ${
          collected
            ? 'h-2.5 w-2.5 bg-[#F5C86B]/72 ring-2 ring-[#FBFAF7]/80'
            : 'h-3.5 w-3.5 bg-[#F5C86B] shadow-[0_0_16px_rgba(245,200,107,0.85)] ring-2 ring-[#FBFAF7]'
        } group-hover:shadow-[0_0_24px_rgba(245,200,107,1)]`}
      />
      {/* Tiny sparkle cross on hover */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute h-5 w-px bg-[#FBFAF7]/90 opacity-0 transition-opacity duration-200 group-hover:opacity-90 group-focus-visible:opacity-90"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute h-px w-5 bg-[#FBFAF7]/90 opacity-0 transition-opacity duration-200 group-hover:opacity-90 group-focus-visible:opacity-90"
      />
    </button>
  );
}
