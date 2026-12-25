import { useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUpRight, Lock, Sparkles } from 'lucide-react';
import {
  ISLAND_ASSETS,
  LAB_FOOTNOTE,
  LAB_GALLERY_ITEMS,
  type LabGalleryItem,
} from '../data/world';
import { TOTAL_WISPS, type WispId } from '../utils/secrets';
import { MaskedReveal } from './MaskedReveal';
import { WispOrb } from './WispOrb';
import { TiltCard } from './TiltCard';

interface ActLabGalleryProps {
  vaultUnlocked: boolean;
  collectedWisps: readonly WispId[];
  onCollectWisp: (wispId: WispId) => void;
  onOpenVault: () => void;
  onHintVaultLocked: () => void;
  onScrollToOffers: () => void;
}

function accentDotColor(accent: LabGalleryItem['accent']): string {
  switch (accent) {
    case 'mint':
      return '#7FD8BE';
    case 'lavender':
      return '#A78BFA';
    case 'gold':
    default:
      return '#F5C86B';
  }
}

export function ActLabGallery({
  vaultUnlocked,
  collectedWisps,
  onCollectWisp,
  onOpenVault,
  onHintVaultLocked,
  onScrollToOffers,
}: ActLabGalleryProps) {
  const [imageError, setImageError] = useState(false);
  const trackRef = useRef<HTMLDivElement | null>(null);

  const scrollTrack = (direction: -1 | 1) => {
    const el = trackRef.current;
    if (!el) return;
    const distance = Math.max(280, Math.round(el.clientWidth * 0.78));
    el.scrollBy({ left: direction * distance, behavior: 'smooth' });
  };

  return (
    <section
      id="lab"
      aria-labelledby="heading-lab"
      className="relative z-10 scroll-mt-16 py-24 sm:py-32"
    >
      <div className="mx-auto max-w-[1280px] px-5 sm:px-8">
        {/* Header + Observatory Conservatory Plate */}
        <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-6">
            <MaskedReveal delay={0.08}>
              <p data-lucid-scope="ink" className="font-mono-label text-[11px] tracking-[0.16em] text-[#23283B]/74">
                Act IV · 360 m
              </p>
            </MaskedReveal>

            <h2
              id="heading-lab"
              data-lucid-scope="ink"
              className="font-display mt-4 text-[clamp(1.95rem,3.6vw,3.1rem)] font-bold leading-[1.08] tracking-[-0.03em] text-[#23283B]"
            >
              <MaskedReveal delay={0} splitLines weightShift maxWordsPerLine={2}>
                The Lab
              </MaskedReveal>
            </h2>

            <MaskedReveal delay={0.12} className="mt-5">
              <p data-lucid-scope="ink" className="max-w-[52ch] text-base leading-[1.7] text-[#23283B]/78">
                Working notes, repo links, and build logs.
              </p>
            </MaskedReveal>

            <div className="mt-7 flex flex-wrap items-center gap-4">
              <div className="inline-flex items-center gap-2">
                <button
                  type="button"
                  data-motion-tier="micro"
                  onClick={() => scrollTrack(-1)}
                  aria-label="Scroll lab gallery left"
                  className="motion-press inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#FBFAF7] text-[#23283B] ring-1 ring-[#23283B]/14 hover:bg-[#EAF2FF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23283B]"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  data-motion-tier="micro"
                  onClick={() => scrollTrack(1)}
                  aria-label="Scroll lab gallery right"
                  className="motion-press inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#FBFAF7] text-[#23283B] ring-1 ring-[#23283B]/14 hover:bg-[#EAF2FF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23283B]"
                >
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <span data-lucid-scope="ink" className="font-mono-label text-[11px] text-[#23283B]/72">
                Horizontal scroll · 3 notes
              </span>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="animate-drift-a">
              <div className="relative aspect-[16/10] w-full overflow-hidden rounded-[26px] bg-[#FBFAF7] ring-1 ring-[#23283B]/8">
                {!imageError ? (
                  <img
                    src={ISLAND_ASSETS.lab}
                    alt="Floating glass skylight conservatory island resting in pastel morning clouds"
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    onError={() => setImageError(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div
                    aria-hidden="true"
                    className="flex h-full w-full items-center justify-center p-8 text-center"
                    style={{
                      background:
                        'linear-gradient(135deg, #EAF2FF 0%, #F6E7F2 55%, #FFE9D6 100%)',
                    }}
                  >
                    <span className="font-display text-lg text-[#23283B]/72">The Lab</span>
                  </div>
                )}
                <div className="absolute right-4 top-4 z-10">
                  <WispOrb
                    wispId="wisp-act-4"
                    collected={collectedWisps.includes('wisp-act-4')}
                    onCollect={onCollectWisp}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Horizontal Drift-Gallery (velocity skewY clamped +-2deg on desktop fine pointer) */}
        <div
          ref={trackRef}
          data-testid="lab-drift-gallery"
          data-motion-tier="scenic"
          data-scroll-skew="true"
          data-lucid-scope="scroll-track"
          aria-label="Act IV horizontal drift gallery"
          className="mt-12 flex snap-x snap-mandatory gap-6 overflow-x-auto pb-5 pt-2"
        >
          {LAB_GALLERY_ITEMS.map((item, idx) => {
            const dotColor = accentDotColor(item.accent);
            const driftClass =
              idx === 0 ? 'animate-drift-b' : idx === 1 ? 'animate-drift-c' : 'animate-drift-a';
            return (
              <TiltCard
                key={item.id}
                className="w-[86vw] max-w-[420px] shrink-0 snap-start sm:w-[390px]"
              >
                <article
                  data-testid={`lab-card-${item.id}`}
                  className={`flex h-full min-h-[270px] flex-col justify-between rounded-[26px] bg-[#FBFAF7]/90 p-7 ring-1 ring-[#23283B]/10 transition-shadow duration-200 hover:bg-[#FBFAF7] hover:shadow-md ${driftClass}`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-mono-label text-[11px] tracking-[0.12em] text-[#23283B]/72">
                        {item.eyebrow}
                      </span>
                      <span
                        aria-hidden="true"
                        className="inline-block h-2.5 w-2.5 rounded-full ring-1 ring-[#23283B]/15"
                        style={{ backgroundColor: dotColor }}
                      />
                    </div>
                    <h3 className="font-display mt-4 text-lg font-bold leading-snug tracking-[-0.02em] text-[#23283B] sm:text-xl">
                      {item.title}
                    </h3>
                    <p className="mt-3 text-sm leading-[1.68] text-[#23283B]/78">
                      {item.summary}
                    </p>
                  </div>

                  <div className="mt-7 border-t border-[#23283B]/10 pt-4">
                    {item.actionKind === 'external' && item.href ? (
                      <a
                        href={item.href}
                        target="_blank"
                        rel="noreferrer"
                        data-motion-tier="micro"
                        className="motion-link gap-1.5 pb-0.5 text-sm font-semibold text-[#23283B] hover:text-[#23283B]/72 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#23283B]"
                      >
                        <span>{item.actionLabel}</span>
                        <ArrowUpRight className="h-4 w-4 text-[#23283B]/72" aria-hidden="true" />
                      </a>
                    ) : vaultUnlocked ? (
                      <button
                        type="button"
                        data-motion-tier="micro"
                        onClick={onOpenVault}
                        className="motion-link gap-2 pb-0.5 text-sm font-semibold text-[#23283B] hover:text-[#23283B]/72 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#23283B]"
                      >
                        <Sparkles className="h-4 w-4 text-[#8a620b]" aria-hidden="true" />
                        <span>{item.actionLabel}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        data-motion-tier="micro"
                        onClick={onHintVaultLocked}
                        className="motion-link gap-2 pb-0.5 text-sm font-medium text-[#23283B]/84 hover:text-[#23283B] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#23283B]"
                      >
                        <Lock className="h-3.5 w-3.5 text-[#8a620b]" aria-hidden="true" />
                        <span>
                          Aurora Vault · {collectedWisps.length}/{TOTAL_WISPS} wisps
                        </span>
                      </button>
                    )}
                  </div>
                </article>
              </TiltCard>
            );
          })}
        </div>

        {/* Footnote & Next stop */}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-[#23283B]/10 pt-6">
          <p
            data-testid="lab-footnote"
            data-lucid-scope="ink"
            className="font-mono-label text-[12px] tracking-[0.04em] text-[#23283B]/74"
          >
            {LAB_FOOTNOTE}
          </p>
          <button
            type="button"
            data-motion-tier="micro"
            data-lucid-scope="ink"
            onClick={onScrollToOffers}
            className="motion-link shrink-0 gap-1.5 whitespace-nowrap pb-0.5 text-sm font-medium text-[#23283B] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#23283B]"
          >
            <span>Offers</span>
            <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
}
