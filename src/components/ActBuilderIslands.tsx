import { ArrowDown, ArrowUp, ArrowUpRight, Layers, Mail } from 'lucide-react';
import {
  BUILDER_ISLANDS,
  type BuilderIslandChapter,
  type BuilderIslandId,
} from '../data/builderIslands';
import type { ChapterId } from '../data/world';
import type { WispId } from '../utils/secrets';
import { MaskedReveal } from './MaskedReveal';
import { WispOrb } from './WispOrb';
import { TiltCard } from './TiltCard';
import { MagneticCta } from './MagneticCta';

interface ActBuilderIslandsProps {
  activeIslandIndex: number;
  inspectedIslandIndex: number | null;
  canInspectDiorama?: boolean;
  collectedWisps: readonly WispId[];
  onCollectWisp: (wispId: WispId) => void;
  onJumpToIsland: (id: BuilderIslandId) => void;
  onToggleInspect: (islandIndex: number) => void;
  onHoverIsland?: (islandIndex: number) => void;
  onNavigate: (id: ChapterId) => void;
}

function honestyDotColor(accent: BuilderIslandChapter['accentColor']): string {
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

export function ActBuilderIslands({
  activeIslandIndex,
  inspectedIslandIndex,
  canInspectDiorama = false,
  collectedWisps,
  onCollectWisp,
  onJumpToIsland,
  onToggleInspect,
  onHoverIsland,
  onNavigate,
}: ActBuilderIslandsProps) {
  return (
    <section
      id="builder"
      aria-labelledby="heading-builder"
      className="relative z-10 scroll-mt-16 py-24 sm:py-28"
    >
      {/* Act II Opening Header & Keyboard Chapter Switcher */}
      <div className="mx-auto max-w-[1280px] px-5 sm:px-8">
        <div className="max-w-2xl">
          <MaskedReveal delay={0.08}>
            <p data-lucid-scope="ink" className="font-mono-label text-[11px] tracking-[0.16em] text-[#23283B]/74">
              Act II · 920 m
            </p>
          </MaskedReveal>
          <h2
            id="heading-builder"
            data-lucid-scope="ink"
            className="font-display mt-3 text-[clamp(2rem,4vw,3.3rem)] font-bold leading-[1.08] tracking-[-0.03em] text-[#23283B]"
          >
            <MaskedReveal delay={0} splitLines weightShift maxWordsPerLine={2}>
              The Builder
            </MaskedReveal>
          </h2>
          <MaskedReveal delay={0.12} className="mt-4">
            <p data-lucid-scope="ink" className="max-w-[54ch] text-base leading-[1.7] text-[#23283B]/76">
              Six projects. One status chip and real links per entry.
            </p>
          </MaskedReveal>
        </div>

        {/* Keyboard-navigable six-chapter quick index */}
        <nav
          aria-label="Act II island chapters"
          className="mt-10 flex flex-wrap gap-2 border-y border-[#23283B]/10 py-4"
        >
          {BUILDER_ISLANDS.map((island) => {
            const isActive = island.islandIndex === activeIslandIndex;
            return (
              <button
                key={island.id}
                type="button"
                onClick={() => onJumpToIsland(island.id)}
                aria-current={isActive ? 'step' : undefined}
                className={`motion-press inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-3.5 py-2 text-xs font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23283B] ${
                  isActive
                    ? 'bg-[#23283B] text-[#FBFAF7]'
                    : 'bg-[#FBFAF7]/80 text-[#23283B]/80 ring-1 ring-[#23283B]/10 hover:bg-[#FBFAF7] hover:text-[#23283B]'
                }`}
              >
                <span className="font-mono-label text-[10px] opacity-70">
                  {island.numberLabel}
                </span>
                <span>{island.title}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Six alternating full-viewport island chapter scenes */}
      <div className="mx-auto max-w-[1280px] px-5 sm:px-8">
        {BUILDER_ISLANDS.map((island, idx) => {
          const isLeftCard = idx % 2 === 0;
          const isActive = island.islandIndex === activeIslandIndex;
          const prevIsland = idx > 0 ? BUILDER_ISLANDS[idx - 1] : null;
          const nextIsland = idx < BUILDER_ISLANDS.length - 1 ? BUILDER_ISLANDS[idx + 1] : null;
          const markerColor = honestyDotColor(island.accentColor);

          return (
            <article
              key={island.id}
              id={island.id}
              data-island-index={island.islandIndex}
              data-active={isActive ? 'true' : 'false'}
              aria-labelledby={`heading-island-${island.id}`}
              tabIndex={-1}
              className="flex min-h-[78svh] scroll-mt-20 items-center py-14 outline-none sm:min-h-[86svh] sm:py-20"
            >
              <div className="grid w-full items-center gap-8 lg:grid-cols-12">
                <div
                  className={
                    isLeftCard
                      ? 'lg:col-span-6 lg:col-start-1'
                      : 'lg:col-span-6 lg:col-start-7'
                  }
                >
                  <TiltCard
                    onHoverChange={(hovering) => onHoverIsland?.(hovering ? island.islandIndex : -1)}
                  >
                  <div
                    className={`rounded-[28px] bg-[#FBFAF7]/88 p-7 transition-shadow duration-300 sm:p-10 ${
                      isActive
                        ? 'ring-1 ring-[#23283B]/18 shadow-[0_18px_50px_-24px_rgba(35,40,59,0.22)]'
                        : 'ring-1 ring-[#23283B]/8'
                    }`}
                  >
                    {/* Index + inspect control + single honesty label per island */}
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <span className="font-mono-label text-[11px] tracking-[0.14em] text-[#23283B]/72">
                        Island {island.numberLabel} · 06
                      </span>
                      <div className="flex flex-wrap items-center gap-2.5">
                        {island.id === 'busfactor' && (
                          <WispOrb
                            wispId="wisp-act-2"
                            collected={collectedWisps.includes('wisp-act-2')}
                            onCollect={onCollectWisp}
                            className="-my-2"
                          />
                        )}
                        {canInspectDiorama && (
                          <button
                            type="button"
                            data-testid={`inspect-btn-${island.id}`}
                            data-motion-tier="micro"
                            data-exploded={inspectedIslandIndex === island.islandIndex ? 'true' : 'false'}
                            aria-pressed={inspectedIslandIndex === island.islandIndex}
                            aria-label={
                              inspectedIslandIndex === island.islandIndex
                                ? `Collapse ${island.title} layers`
                                : `Inspect ${island.title} layers`
                            }
                            onClick={() => onToggleInspect(island.islandIndex)}
                            className={`motion-press font-mono-label inline-flex min-h-[32px] items-center gap-1.5 rounded-lg px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.1em] ring-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23283B] ${
                              inspectedIslandIndex === island.islandIndex
                                ? 'bg-[#23283B] text-[#FBFAF7] ring-[#23283B]'
                                : 'bg-[#EAF2FF]/80 text-[#23283B] ring-[#23283B]/15 hover:bg-[#EAF2FF]'
                            }`}
                          >
                            <Layers className="h-3 w-3" aria-hidden="true" />
                            <span>
                              {inspectedIslandIndex === island.islandIndex ? 'Collapse' : 'Inspect'}
                            </span>
                          </button>
                        )}
                        <span
                          data-testid={`honesty-label-${island.id}`}
                          className="font-mono-label inline-flex items-center gap-2 text-[11px] font-bold tracking-[0.12em] text-[#23283B]"
                        >
                          <span
                            aria-hidden="true"
                            className="inline-block h-2 w-2 rounded-full ring-1 ring-[#23283B]/15"
                            style={{ backgroundColor: markerColor }}
                          />
                          {island.honestyLabel}
                        </span>
                      </div>
                    </div>

                    <h3
                      id={`heading-island-${island.id}`}
                      className="font-display mt-5 text-[clamp(1.65rem,3vw,2.45rem)] font-bold leading-[1.1] tracking-[-0.03em] text-[#23283B]"
                    >
                      <MaskedReveal delay={0} splitLines weightShift maxWordsPerLine={2}>
                        {island.title}
                      </MaskedReveal>
                    </h3>

                    <MaskedReveal delay={0.09} className="mt-4">
                      <p className="text-lg font-medium leading-[1.45] text-[#23283B]">
                        “{island.quote}”
                      </p>
                    </MaskedReveal>

                    <MaskedReveal delay={0.14} className="mt-4">
                      <p className="max-w-[58ch] text-pretty text-[15px] leading-[1.78] text-[#23283B]/84 sm:text-base">
                        {island.body}
                      </p>
                    </MaskedReveal>

                    {/* Tiny Space Mono decision / outcome chips */}
                    {island.notes && island.notes.length > 0 && (
                      <div className="mt-4 flex flex-wrap gap-2">
                        {island.notes.map((note) => (
                          <span
                            key={`${island.id}-${note.kind}`}
                            className="inline-flex items-center gap-1.5 rounded-full bg-[#EAF2FF]/72 px-3 py-1 text-xs leading-snug text-[#23283B]/86 ring-1 ring-[#23283B]/10"
                          >
                            <span className="font-mono-label text-[9px] font-bold uppercase tracking-[0.12em] text-[#23283B]/72">
                              {note.kind}
                            </span>
                            <span aria-hidden="true" className="text-[#23283B]/35">
                              ·
                            </span>
                            <span>{note.text}</span>
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Real external links */}
                    {island.links && island.links.length > 0 && (
                      <div className="mt-7 flex flex-wrap items-center gap-3">
                        {island.links.map((link) => (
                          <a
                            key={link.href}
                            href={link.href}
                            target={link.external ? '_blank' : undefined}
                            rel={link.external ? 'noopener noreferrer' : undefined}
                            className="motion-press inline-flex min-h-[42px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#23283B] px-5 py-2.5 text-xs font-semibold text-[#FBFAF7] hover:opacity-88 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23283B] sm:text-sm"
                          >
                            <span>{link.label}</span>
                            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </a>
                        ))}
                      </div>
                    )}

                    {/* Direct mailto CTA (CNC Microfactory) */}
                    {island.cta && (
                      <div className="mt-7 flex flex-wrap items-center gap-3">
                        <MagneticCta>
                          <a
                            href={island.cta.href}
                            className="motion-press inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-full bg-[#FF7A59] px-6 py-2.5 text-sm font-semibold text-[#23283B] hover:bg-[#f26846] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23283B]"
                          >
                            <Mail className="h-4 w-4" aria-hidden="true" />
                            <span>{island.cta.label}</span>
                          </a>
                        </MagneticCta>
                      </div>
                    )}

                    {/* Empty artifact slots rendered cleanly as subtle "soon" chips */}
                    {island.slots && island.slots.length > 0 && (
                      <div
                        className="mt-6 flex flex-wrap items-center gap-2.5 border-t border-[#23283B]/8 pt-5"
                        aria-label="Upcoming artifacts"
                      >
                        {island.slots.map((slot) => (
                          <span
                            key={slot.id}
                            className="inline-flex items-center gap-2 rounded-full bg-[#EAF2FF]/75 px-3 py-1 text-xs text-[#23283B]/72 ring-1 ring-[#23283B]/8"
                          >
                            <span>{slot.label}</span>
                            <span aria-hidden="true" className="text-[#23283B]/35">
                              ·
                            </span>
                            <span className="font-mono-label text-[10px] tracking-[0.08em] text-[#23283B]/72">
                              soon
                            </span>
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Keyboard-navigable Previous / Next chapter controls */}
                    <div className="mt-7 flex flex-wrap items-center justify-between gap-4 border-t border-[#23283B]/10 pt-5 text-xs font-medium text-[#23283B]/75">
                      {prevIsland ? (
                        <button
                          type="button"
                          data-motion-tier="micro"
                          onClick={() => onJumpToIsland(prevIsland.id)}
                          className="motion-link min-h-[38px] gap-1.5 whitespace-nowrap pb-0.5 hover:text-[#23283B] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#23283B]"
                        >
                          <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{prevIsland.title}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          data-motion-tier="micro"
                          onClick={() => onNavigate('operator')}
                          className="motion-link min-h-[38px] gap-1.5 whitespace-nowrap pb-0.5 hover:text-[#23283B] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#23283B]"
                        >
                          <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Act I</span>
                        </button>
                      )}

                      {nextIsland ? (
                        <button
                          type="button"
                          data-motion-tier="micro"
                          onClick={() => onJumpToIsland(nextIsland.id)}
                          className="motion-link min-h-[38px] gap-1.5 whitespace-nowrap pb-0.5 hover:text-[#23283B] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#23283B]"
                        >
                          <span>{nextIsland.title}</span>
                          <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          data-motion-tier="micro"
                          onClick={() => onNavigate('systems')}
                          className="motion-link min-h-[38px] gap-1.5 whitespace-nowrap pb-0.5 hover:text-[#23283B] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#23283B]"
                        >
                          <span>Continue to Act III</span>
                          <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                  </TiltCard>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
