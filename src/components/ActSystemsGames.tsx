import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, Sparkles } from 'lucide-react';
import { ISLAND_ASSETS, type ChapterId } from '../data/world';
import type {
  ArcadeGameId,
  GameCompletionMeta,
  LumenCompletionState,
} from '../utils/gameMeta';
import type { WispId } from '../utils/secrets';
import { usePrefersReducedMotion } from '../utils/usePrefersReducedMotion';
import { MaskedReveal } from './MaskedReveal';
import { GameErrorBoundary } from './GameErrorBoundary';
import { WispOrb } from './WispOrb';

const LazySignalStormGame = lazy(() =>
  import('./games/SignalStormGame').then((m) => ({ default: m.SignalStormGame }))
);
const LazySchemaGuardianGame = lazy(() =>
  import('./games/SchemaGuardianGame').then((m) => ({ default: m.SchemaGuardianGame }))
);

interface ActSystemsGamesProps {
  lumen: number;
  lumenState: LumenCompletionState;
  collectedWisps: readonly WispId[];
  onCollectWisp: (wispId: WispId) => void;
  onGameComplete: (gameId: ArcadeGameId, score: number, meta?: GameCompletionMeta) => number;
  onNavigate: (id: ChapterId) => void;
}

function GameChunkFallback({ title }: { title: string }) {
  return (
    <div
      aria-busy="true"
      className="flex min-h-[540px] flex-col items-center justify-center rounded-[30px] bg-[#FBFAF7]/88 p-6 text-center ring-1 ring-[#23283B]/10"
    >
      <p className="font-mono-label text-[11px] tracking-[0.14em] text-[#23283B]/72">
        Loading {title}…
      </p>
    </div>
  );
}

export function ActSystemsGames({
  lumen,
  lumenState,
  collectedWisps,
  onCollectWisp,
  onGameComplete,
  onNavigate,
}: ActSystemsGamesProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const gatesRef = useRef<HTMLDivElement | null>(null);
  const [gatesMaterialized, setGatesMaterialized] = useState(prefersReducedMotion);
  const [imageError, setImageError] = useState(false);

  useEffect(() => {
    if (prefersReducedMotion || gatesMaterialized) return;
    const node = gatesRef.current;
    if (!node) return;
    if (typeof IntersectionObserver === 'undefined') {
      setGatesMaterialized(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setGatesMaterialized(true);
          io.disconnect();
        }
      },
      { threshold: 0.12 }
    );
    io.observe(node);
    return () => io.disconnect();
  }, [gatesMaterialized, prefersReducedMotion]);

  const scrollToElement = useCallback((elementId: string) => {
    const el = document.getElementById(elementId);
    if (!el) return;
    const top = Math.max(0, el.getBoundingClientRect().top + window.scrollY - 76);
    window.scrollTo({ top, behavior: 'smooth' });
  }, []);

  const handleCompleteSignal = useCallback(
    (score: number, meta?: GameCompletionMeta) => onGameComplete('signal-storm', score, meta),
    [onGameComplete]
  );

  const handleCompleteSchema = useCallback(
    (score: number, meta?: GameCompletionMeta) => onGameComplete('schema-guardian', score, meta),
    [onGameComplete]
  );

  const handleSkipSignal = useCallback(() => {
    scrollToElement('game-schema-guardian');
  }, [scrollToElement]);

  const handleSkipSchema = useCallback(() => {
    onNavigate('lab');
  }, [onNavigate]);

  return (
    <section
      id="systems"
      aria-labelledby="heading-systems"
      className="relative z-10 scroll-mt-16 py-16 sm:py-20"
    >
      <div className="mx-auto max-w-[1280px] px-5 sm:px-8">
        {/* Act III Editorial Header */}
        <div className="grid items-center gap-6 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <MaskedReveal delay={0.08}>
              <p data-lucid-scope="ink" className="font-mono-label text-[11px] tracking-[0.16em] text-[#23283B]/72">
                Act III · 640 m
              </p>
            </MaskedReveal>
            <h2
              id="heading-systems"
              data-lucid-scope="ink"
              className="font-display mt-2 text-[clamp(1.9rem,3.6vw,2.9rem)] font-bold leading-[1.08] tracking-[-0.03em] text-[#23283B]"
            >
              <MaskedReveal delay={0} splitLines weightShift maxWordsPerLine={2}>
                The Systems
              </MaskedReveal>
            </h2>
            <MaskedReveal delay={0.12} className="mt-3">
              <p data-lucid-scope="ink" className="max-w-[58ch] text-sm leading-[1.65] text-[#23283B]/80 sm:text-[15px]">
                Two optional 30-second triage and verification games. +15 Lumen each. Skip straight to
                Act IV.
              </p>
            </MaskedReveal>

            {/* Quick status & jump strip (never gates content) */}
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span
                data-testid="systems-lumen-pill"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#F5C86B]/38 px-3.5 py-1.5 font-mono-label text-[11px] font-bold text-[#23283B] ring-1 ring-[#23283B]/10"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Lumen {lumen}/100</span>
              </span>
              <button
                type="button"
                data-motion-tier="micro"
                onClick={() => scrollToElement('game-signal-storm')}
                className="motion-press inline-flex min-h-[34px] items-center rounded-full bg-[#FBFAF7]/88 px-3.5 text-xs font-medium text-[#23283B] ring-1 ring-[#23283B]/12 hover:bg-[#FBFAF7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23283B]"
              >
                01 Signal Storm {lumenState.signalStormDone ? '· done' : ''}
              </button>
              <button
                type="button"
                data-motion-tier="micro"
                onClick={() => scrollToElement('game-schema-guardian')}
                className="motion-press inline-flex min-h-[34px] items-center rounded-full bg-[#FBFAF7]/88 px-3.5 text-xs font-medium text-[#23283B] ring-1 ring-[#23283B]/12 hover:bg-[#FBFAF7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23283B]"
              >
                02 Schema Guardian {lumenState.schemaGuardianDone ? '· done' : ''}
              </button>
              <button
                type="button"
                data-motion-tier="micro"
                data-lucid-scope="ink"
                onClick={() => onNavigate('lab')}
                className="motion-link min-h-[34px] gap-1 px-2 text-xs font-medium text-[#23283B]/78 hover:text-[#23283B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23283B]"
              >
                <span>Skip games to Act IV</span>
                <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <WispOrb
                wispId="wisp-act-3"
                collected={collectedWisps.includes('wisp-act-3')}
                onCollect={onCollectWisp}
              />
            </div>
          </div>

          <div className="hidden lg:col-span-4 lg:block">
            <div className="relative overflow-hidden rounded-[24px] bg-[#FBFAF7]/70 p-1.5 ring-1 ring-[#23283B]/8">
              <div className="aspect-[21/10] w-full overflow-hidden rounded-[18px]">
                {!imageError ? (
                  <img
                    src={ISLAND_ASSETS.systems}
                    alt="Small balanced floating stepping-stone islands linked by pale stone arches in soft dawn fog"
                    className="h-full w-full scale-[1.12] object-cover"
                    loading="lazy"
                    onError={() => setImageError(true)}
                  />
                ) : (
                  <div
                    aria-hidden="true"
                    className="flex h-full w-full items-center justify-center p-4 text-center"
                    style={{
                      background:
                        'linear-gradient(135deg, #EAF2FF 0%, #F6E7F2 55%, #FFE9D6 100%)',
                    }}
                  >
                    <span className="font-display text-sm text-[#23283B]/72">The Systems</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Two Optional Lazy-Loaded 30s Pastel Arcade Games with Individual Error Boundaries */}
        <div
          ref={gatesRef}
          data-testid="systems-gate-materialize"
          data-materialized={gatesMaterialized ? 'true' : 'false'}
          className="systems-gate-materialize mt-8 grid items-stretch gap-6 xl:grid-cols-2"
        >
          <GameErrorBoundary
            title="Signal Storm"
            caption="Triage study. Skip ahead anytime."
          >
            <Suspense fallback={<GameChunkFallback title="Signal Storm" />}>
              <LazySignalStormGame
                lumenAwarded={lumenState.signalStormDone}
                onComplete={handleCompleteSignal}
                onSkip={handleSkipSignal}
              />
            </Suspense>
          </GameErrorBoundary>

          <GameErrorBoundary
            title="Schema Guardian"
            caption="Verification study. Skip ahead anytime."
          >
            <Suspense fallback={<GameChunkFallback title="Schema Guardian" />}>
              <LazySchemaGuardianGame
                lumenAwarded={lumenState.schemaGuardianDone}
                onComplete={handleCompleteSchema}
                onSkip={handleSkipSchema}
              />
            </Suspense>
          </GameErrorBoundary>
        </div>
      </div>
    </section>
  );
}
