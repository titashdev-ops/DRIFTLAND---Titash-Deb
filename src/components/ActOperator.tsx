import { useEffect, useRef, useState } from 'react';
import { ArrowDown } from 'lucide-react';
import {
  ISLAND_ASSETS,
  OPERATOR_COPY_VERBATIM,
  PORTRAIT_IMAGE_URL,
  TIMELINE_WAYPOINTS,
  type ChapterId,
  type TimelineWaypoint,
} from '../data/world';
import type { WispId } from '../utils/secrets';
import { usePrefersReducedMotion } from '../utils/usePrefersReducedMotion';
import { MaskedReveal } from './MaskedReveal';
import { WispOrb } from './WispOrb';
import { MagneticCta } from './MagneticCta';

function ConstellationLines({
  listRef,
}: {
  listRef: React.RefObject<HTMLOListElement | null>;
}) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const pathRef = useRef<SVGPathElement>(null);
  const [geom, setGeom] = useState<{
    w: number;
    h: number;
    d: string;
    points: Array<{ x: number; y: number }>;
  }>({ w: 0, h: 0, d: '', points: [] });
  const [length, setLength] = useState(0);
  const [progress, setProgress] = useState(prefersReducedMotion ? 1 : 0);

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;

    const measure = () => {
      const box = list.getBoundingClientRect();
      if (box.width < 10 || box.height < 10) return;
      const dots = Array.from(
        list.querySelectorAll<HTMLElement>('.timeline-constellation-dot')
      );
      const pts = dots.map((dot) => {
        const r = dot.getBoundingClientRect();
        return {
          x: r.left - box.left + r.width * 0.5,
          y: r.top - box.top + r.height * 0.5,
        };
      });
      if (pts.length < 2) return;
      const d = pts
        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
        .join(' ');
      setGeom({ w: box.width, h: box.height, d, points: pts });
    };

    measure();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    ro?.observe(list);
    window.addEventListener('resize', measure, { passive: true });
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [listRef]);

  useEffect(() => {
    if (pathRef.current) {
      setLength(pathRef.current.getTotalLength());
    }
  }, [geom.d]);

  useEffect(() => {
    if (prefersReducedMotion) {
      setProgress(1);
      return;
    }
    const list = listRef.current;
    if (!list) return;

    let rafId = 0;
    const update = () => {
      rafId = 0;
      const rect = list.getBoundingClientRect();
      const vh = window.innerHeight || 900;
      const start = vh * 0.88;
      const end = -rect.height * 0.18;
      const raw = (start - rect.top) / (start - end);
      setProgress(Math.max(0, Math.min(1, raw)));
    };
    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [listRef, prefersReducedMotion]);

  if (!geom.d) return null;
  const dashOffset = length > 0 ? length * (1 - progress) : 0;

  return (
    <svg
      data-testid="constellation-svg"
      data-progress={progress.toFixed(2)}
      aria-hidden="true"
      width={geom.w}
      height={geom.h}
      viewBox={`0 0 ${geom.w} ${geom.h}`}
      className="pointer-events-none absolute inset-0 z-0 overflow-visible"
    >
      {/* Subtle ghost track */}
      <path
        d={geom.d}
        fill="none"
        stroke="rgba(35, 40, 59, 0.12)"
        strokeWidth="1.5"
        strokeDasharray="4 6"
      />
      {/* Scroll-drawn golden constellation line */}
      <path
        ref={pathRef}
        d={geom.d}
        fill="none"
        stroke="rgba(218, 165, 58, 0.9)"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray={length || undefined}
        strokeDashoffset={length ? dashOffset : undefined}
      />
      {geom.points.map((p, i) => {
        const threshold = geom.points.length > 1 ? i / (geom.points.length - 1) : 0;
        const lit = progress >= threshold - 0.04;
        return (
          <circle
            key={i}
            cx={p.x}
            cy={p.y}
            r={lit ? 7.5 : 3.5}
            fill={lit ? 'rgba(245, 200, 107, 0.42)' : 'rgba(35, 40, 59, 0.08)'}
            stroke={lit ? 'rgba(218, 165, 58, 0.85)' : 'none'}
            strokeWidth="1.25"
          />
        );
      })}
    </svg>
  );
}

interface ActOperatorProps {
  onNavigate: (id: ChapterId) => void;
  onStartProject: () => void;
  collectedWisps: readonly WispId[];
  onCollectWisp: (wispId: WispId) => void;
}

function accentMarkerColor(accent: TimelineWaypoint['accent']): string {
  switch (accent) {
    case 'mint':
      return '#7FD8BE';
    case 'lavender':
      return '#A78BFA';
    case 'gold':
      return '#F5C86B';
    case 'coral':
    default:
      return '#FF7A59';
  }
}

function driftClass(variant: TimelineWaypoint['driftVariant']): string {
  switch (variant) {
    case 'a':
      return 'animate-drift-a';
    case 'b':
      return 'animate-drift-b';
    case 'c':
    default:
      return 'animate-drift-c';
  }
}

export function ActOperator({
  onNavigate,
  onStartProject,
  collectedWisps,
  onCollectWisp,
}: ActOperatorProps) {
  const [imageError, setImageError] = useState(false);
  const timelineListRef = useRef<HTMLOListElement | null>(null);

  return (
    <section
      id="operator"
      aria-labelledby="heading-operator"
      className="relative z-10 pt-24 pb-24 sm:pt-28 sm:pb-32"
    >
      {/* Opening Dawn Horizon Frame */}
      <div className="mx-auto max-w-[1280px] px-5 sm:px-8">
        <div className="relative overflow-hidden rounded-[28px] bg-[#EAF2FF]/25 ring-1 ring-[#23283B]/8 md:bg-transparent md:ring-0">
          {!imageError ? (
            <img
              src={ISLAND_ASSETS.horizon}
              alt="Floating pastel limestone islands drifting in dawn clouds"
              referrerPolicy="no-referrer"
              loading="eager"
              fetchPriority="high"
              onError={() => setImageError(true)}
              className="absolute inset-0 h-full w-full object-cover object-right md:hidden"
            />
          ) : (
            <div
              aria-hidden="true"
              className="absolute inset-0 md:hidden"
              style={{
                background:
                  'linear-gradient(135deg, #EAF2FF 0%, #F6E7F2 50%, #FFE9D6 100%)',
              }}
            />
          )}

          {/* Mobile legibility veil */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#FBFAF7]/94 via-[#EAF2FF]/82 to-[#EAF2FF]/35 md:hidden"
          />

          <div className="relative z-10 grid min-h-[430px] items-end px-6 py-12 sm:min-h-[500px] sm:px-4 sm:py-16 lg:grid-cols-12">
            <div className="max-w-xl rounded-3xl bg-[#FBFAF7]/0 p-0 md:bg-[#FBFAF7]/72 md:p-8 md:ring-1 md:ring-[#23283B]/8 lg:col-span-6">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex items-center gap-3">
                    <MaskedReveal delay={0.08}>
                      <p className="font-mono-label text-[11px] tracking-[0.16em] text-[#23283B]/72">
                        Act I · 1,200 m
                      </p>
                    </MaskedReveal>
                    {/* Persistent Wisp 1 in Act I header so Vault stays 5/5 unlockable even when skipping preloader */}
                    <div data-testid="operator-header-wisp">
                      <WispOrb
                        wispId="wisp-act-0"
                        collected={collectedWisps.includes('wisp-act-0')}
                        onCollect={onCollectWisp}
                      />
                    </div>
                  </div>

                  <h1
                    id="heading-operator"
                    className="font-display mt-3 text-[clamp(1.68rem,4.6vw,3.45rem)] font-bold leading-[1.06] tracking-[-0.03em] text-[#23283B]"
                  >
                    <MaskedReveal delay={0} splitLines weightShift maxWordsPerLine={2}>
                      The Operator
                    </MaskedReveal>
                  </h1>
                </div>

                {/* Cloud-framed circular portrait slot (renders monogram cleanly until photo URL is set) */}
                <div
                  data-testid="operator-portrait-frame"
                  aria-label="Titash Deb portrait frame"
                  className="relative h-24 w-24 shrink-0 self-start rounded-full p-1.5 sm:h-28 sm:w-28 sm:self-center"
                  style={{
                    background:
                      'radial-gradient(circle at 30% 25%, #FBFAF7 0%, #EAF2FF 48%, #F6E7F2 78%, #FFE9D6 100%)',
                    boxShadow:
                      '0 0 0 4px rgba(251, 250, 247, 0.92), 0 0 0 8px rgba(234, 242, 255, 0.72), 0 12px 26px -14px rgba(35, 40, 59, 0.25)',
                  }}
                >
                  {/* Soft orbiting cloud puffs */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -bottom-1 -left-2 h-5 w-8 rounded-full bg-[#FBFAF7]/92 shadow-sm"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -right-1.5 top-2 h-4 w-7 rounded-full bg-[#FBFAF7]/88 shadow-sm"
                  />
                  <div className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-[#EAF2FF] via-[#F6E7F2] to-[#FFE9D6] ring-1 ring-[#23283B]/10">
                    {PORTRAIT_IMAGE_URL ? (
                      <img
                        src={PORTRAIT_IMAGE_URL}
                        alt="Portrait of Titash Deb"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span
                        aria-hidden="true"
                        className="font-display text-lg font-bold tracking-[-0.04em] text-[#23283B]/72 sm:text-xl"
                      >
                        TD
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <MaskedReveal delay={0.12} className="mt-5">
                <p className="max-w-lg text-base leading-[1.68] text-[#23283B]/80 sm:text-lg">
                  Titash Deb. AI-native product builder. Regulated service ops turned into
                  inspectable tools.
                </p>
              </MaskedReveal>

              <MaskedReveal delay={0.16} className="mt-8">
                <div className="flex flex-wrap items-center gap-6">
                  <MagneticCta>
                    <button
                      type="button"
                      onClick={() => {
                        const el = document.getElementById('operator-story');
                        el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      }}
                      className="motion-press inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full bg-[#23283B] px-6 py-3 text-sm font-semibold text-[#FBFAF7] hover:opacity-92 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23283B]"
                    >
                      <span>Read the record</span>
                      <ArrowDown className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </MagneticCta>
                  <button
                    type="button"
                    data-motion-tier="micro"
                    onClick={onStartProject}
                    className="motion-link shrink-0 whitespace-nowrap pb-0.5 text-sm font-medium text-[#23283B] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#23283B]"
                  >
                    Start a project
                  </button>
                </div>
              </MaskedReveal>
            </div>
          </div>
        </div>
      </div>

      {/* Verbatim narrative block */}
      <div id="operator-story" className="mx-auto mt-20 max-w-[1280px] scroll-mt-24 px-5 sm:mt-28 sm:px-8">
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-4">
            <p data-lucid-scope="ink" className="font-mono-label text-[11px] tracking-[0.14em] text-[#23283B]/74">
              Origin note
            </p>
            <h2 data-lucid-scope="ink" className="font-display mt-3 text-2xl font-bold leading-snug tracking-[-0.025em] text-[#23283B] sm:text-3xl">
              <MaskedReveal splitLines weightShift maxWordsPerLine={2}>
                Making hidden work visible.
              </MaskedReveal>
            </h2>
            <MaskedReveal delay={0.1} className="mt-4">
              <p data-lucid-scope="ink" className="text-sm leading-relaxed text-[#23283B]/72">
                Mahatma Gandhi University · Firstsource · Concentrix · Autodesk desk · Independent
              </p>
            </MaskedReveal>
          </div>

          <div className="lg:col-span-8">
            <div className="rounded-3xl bg-[#FBFAF7]/88 p-7 ring-1 ring-[#23283B]/8 sm:p-10">
              <p
                data-testid="operator-verbatim-copy"
                className="max-w-[60ch] text-pretty text-base leading-[1.8] text-[#23283B]/88 sm:text-[17px]"
              >
                {OPERATOR_COPY_VERBATIM}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Floating Chronological Timeline Waypoints */}
      <div className="mx-auto mt-24 max-w-[1280px] px-5 sm:mt-32 sm:px-8">
        <div className="flex flex-col justify-between gap-4 border-b border-[#23283B]/10 pb-6 sm:flex-row sm:items-end">
          <div>
            <p data-lucid-scope="ink" className="font-mono-label text-[11px] tracking-[0.14em] text-[#23283B]/74">
              Chronological waypoints
            </p>
            <h3 data-lucid-scope="ink" className="font-display mt-2 text-xl font-bold tracking-[-0.02em] text-[#23283B] sm:text-2xl">
              <MaskedReveal splitLines weightShift>
                2012 to 2026
              </MaskedReveal>
            </h3>
          </div>
          <p data-lucid-scope="ink" className="font-mono-label text-[11px] text-[#23283B]/72">
            Ten entries · 2012–2026
          </p>
        </div>

        <div className="relative mt-12 lg:mt-14">
          <ConstellationLines listRef={timelineListRef} />
          <ol
            ref={timelineListRef}
            aria-label="Chronological career waypoints"
            data-testid="timeline-waypoints"
            className="relative z-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-2 lg:gap-x-10 lg:gap-y-6"
          >
            {TIMELINE_WAYPOINTS.map((wp, index) => {
              const isOffset = index % 2 === 1;
              const dotColor = accentMarkerColor(wp.accent);
              return (
                <li
                  key={wp.id}
                  className={`${isOffset ? 'lg:translate-y-7' : ''} ${driftClass(wp.driftVariant)}`}
                >
                  <div className="relative flex h-full flex-col justify-between rounded-2xl bg-[#FBFAF7]/82 px-6 py-5 ring-1 ring-[#23283B]/8 transition-shadow duration-200 hover:bg-[#FBFAF7] hover:shadow-sm">
                    <div className="flex items-center justify-between gap-4">
                      <span className="font-mono-label text-[12px] tracking-[0.04em] text-[#23283B]/72">
                        {wp.period}
                      </span>
                      <span className="flex items-center gap-2 font-mono-label text-[11px] text-[#23283B]/72">
                        <span>{String(index + 1).padStart(2, '0')}</span>
                        <span
                          aria-hidden="true"
                          className="timeline-constellation-dot inline-block h-2 w-2 rounded-full ring-1 ring-[#23283B]/15"
                          style={{ backgroundColor: dotColor }}
                        />
                      </span>
                    </div>
                    <div className="mt-3 flex items-end justify-between gap-2">
                      <p className="text-base font-medium leading-snug text-[#23283B]">
                        {wp.label}
                      </p>
                      {wp.id === 'wp-dgca' && (
                        <WispOrb
                          wispId="wisp-act-1"
                          collected={collectedWisps.includes('wisp-act-1')}
                          onCollect={onCollectWisp}
                          className="-mr-2 -mb-2 shrink-0"
                        />
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>

        <div className="mt-20 flex flex-wrap items-center justify-between gap-4 border-t border-[#23283B]/10 pt-8 lg:mt-24">
          <p data-lucid-scope="ink" className="text-sm text-[#23283B]/72">
            Next: Act II, The Builder.
          </p>
          <button
            type="button"
            data-motion-tier="micro"
            data-lucid-scope="ink"
            onClick={() => onNavigate('builder')}
            className="motion-link gap-2 pb-0.5 text-sm font-medium text-[#23283B] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#23283B]"
          >
            Continue to Act II
            <ArrowDown className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
}
