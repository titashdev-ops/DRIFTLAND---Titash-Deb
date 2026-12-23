import { useState } from 'react';
import { ArrowDown } from 'lucide-react';
import type { ChapterId } from '../data/world';
import { MaskedReveal } from './MaskedReveal';

interface PlaceholderActProps {
  id: ChapterId;
  actLabel: string;
  altitudeLabel: string;
  title: string;
  description: string;
  upcomingLine: string;
  imageSrc: string;
  imageAlt: string;
  cropMargin?: boolean;
  reverse?: boolean;
  driftVariant: 'a' | 'b' | 'c';
  nextChapterId: ChapterId;
  nextLabel: string;
  cornerSlot?: React.ReactNode;
  onNavigate: (id: ChapterId) => void;
  onStartProject: () => void;
}

export function PlaceholderAct({
  id,
  actLabel,
  altitudeLabel,
  title,
  description,
  upcomingLine,
  imageSrc,
  imageAlt,
  cropMargin = false,
  reverse = false,
  driftVariant,
  nextChapterId,
  nextLabel,
  cornerSlot,
  onNavigate,
  onStartProject,
}: PlaceholderActProps) {
  const [imageError, setImageError] = useState(false);

  const driftClass =
    driftVariant === 'a'
      ? 'animate-drift-a'
      : driftVariant === 'b'
      ? 'animate-drift-b'
      : 'animate-drift-c';

  return (
    <section
      id={id}
      aria-labelledby={`heading-${id}`}
      className="relative z-10 scroll-mt-16 py-24 sm:py-32"
    >
      <div className="mx-auto max-w-[1280px] px-5 sm:px-8">
        <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-14">
          {/* Editorial copy column */}
          <div className={`lg:col-span-5 ${reverse ? 'lg:order-2' : 'lg:order-1'}`}>
            <MaskedReveal>
              <p className="font-mono-label text-[11px] tracking-[0.16em] text-[#23283B]/72">
                {actLabel} · {altitudeLabel}
              </p>
            </MaskedReveal>

            <MaskedReveal delay={0.07} className="mt-4">
              <h2
                id={`heading-${id}`}
                className="font-display text-[clamp(1.9rem,3.6vw,3rem)] font-bold leading-[1.1] tracking-[-0.03em] text-[#23283B]"
              >
                {title}
              </h2>
            </MaskedReveal>

            <MaskedReveal delay={0.12} className="mt-5">
              <p className="max-w-[52ch] text-base leading-[1.7] text-[#23283B]/78">
                {description}
              </p>
            </MaskedReveal>

            <p className="mt-6 border-t border-[#23283B]/10 pt-5 text-sm leading-relaxed text-[#23283B]/65">
              {upcomingLine}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-6">
              <button
                type="button"
                onClick={onStartProject}
                className="inline-flex shrink-0 items-center whitespace-nowrap rounded-full bg-[#FBFAF7] px-5 py-2.5 text-sm font-medium text-[#23283B] ring-1 ring-[#23283B]/14 transition-colors hover:bg-[#FF7A59] hover:ring-[#FF7A59] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23283B]"
              >
                Ask about this work
              </button>
              <button
                type="button"
                onClick={() => onNavigate(nextChapterId)}
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap border-b border-[#23283B]/28 pb-0.5 text-sm font-medium text-[#23283B]/82 transition-colors hover:border-[#23283B] hover:text-[#23283B] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#23283B]"
              >
                <span>{nextLabel}</span>
                <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Floating Island Plate */}
          <div className={`lg:col-span-7 ${reverse ? 'lg:order-1' : 'lg:order-2'}`}>
            <div className={driftClass}>
              <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[26px] bg-[#FBFAF7] ring-1 ring-[#23283B]/8">
                {!imageError ? (
                  <img
                    src={imageSrc}
                    alt={imageAlt}
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    onError={() => setImageError(true)}
                    className={`h-full w-full object-cover ${cropMargin ? 'scale-[1.12]' : ''}`}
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
                    <span className="font-display text-lg text-[#23283B]/72">{title}</span>
                  </div>
                )}
                {cornerSlot && (
                  <div className="absolute right-4 top-4 z-10">{cornerSlot}</div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
