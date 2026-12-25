import { ArrowUpRight } from 'lucide-react';
import { OFFERS, OFFERS_PRICING_LINE, type OfferDefinition } from '../data/world';
import { MaskedReveal } from './MaskedReveal';
import { MagneticCta } from './MagneticCta';
import { TiltCard } from './TiltCard';

interface OffersSectionProps {
  onSelectOffer: (offerTitle: string) => void;
}

function renderOfferDetail(detail: string) {
  const token = '2–3 weeks';
  const idx = detail.indexOf(token);
  if (idx === -1) return detail;
  return (
    <>
      {detail.slice(0, idx)}
      <span className="whitespace-nowrap">{token}</span>
      {detail.slice(idx + token.length)}
    </>
  );
}

function renderOfferLabel(offer: OfferDefinition) {
  if (!offer.detail) return offer.title;
  return (
    <>
      {offer.title}: {renderOfferDetail(offer.detail)}
    </>
  );
}

export function OffersSection({ onSelectOffer }: OffersSectionProps) {
  const leadOffer = OFFERS.find((o) => o.lead);
  const secondaryOffers = OFFERS.filter((o) => !o.lead);

  return (
    <section
      id="offers"
      aria-labelledby="heading-offers"
      className="relative z-10 scroll-mt-16 py-20 sm:py-24"
    >
      <div className="mx-auto max-w-[1280px] px-5 sm:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <MaskedReveal delay={0.08}>
              <p data-lucid-scope="ink" className="font-mono-label text-[11px] tracking-[0.16em] text-[#23283B]/74">
                Engagements
              </p>
            </MaskedReveal>
            <h2
              id="heading-offers"
              data-lucid-scope="ink"
              className="font-display mt-3 text-[clamp(1.8rem,3.2vw,2.75rem)] font-bold leading-[1.1] tracking-[-0.03em] text-[#23283B]"
            >
              <MaskedReveal delay={0} splitLines weightShift maxWordsPerLine={2}>
                Scoped engagements.
              </MaskedReveal>
            </h2>
          </div>
          <p
            data-testid="offers-pricing-line"
            data-lucid-scope="ink"
            className="font-mono-label text-sm font-bold tracking-[0.06em] text-[#23283B]/78"
          >
            {OFFERS_PRICING_LINE}
          </p>
        </div>

        <div className="mt-10 grid gap-5 lg:grid-cols-12">
          {leadOffer && (
            <MagneticCta className="flex lg:col-span-6">
              <button
                type="button"
                data-testid={`offer-card-${leadOffer.id}`}
                onClick={() => onSelectOffer(leadOffer.title)}
                className="motion-press group flex w-full flex-col justify-between rounded-[28px] bg-[#FF7A59] p-8 text-left text-[#23283B] ring-1 ring-[#23283B]/12 hover:bg-[#f66e4c] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23283B] lg:p-10"
              >
                <div>
                  <p className="font-mono-label text-[11px] font-bold tracking-[0.14em] text-[#23283B]">
                    Lead offer
                  </p>
                  <h3 className="font-display mt-4 text-xl font-bold leading-snug tracking-[-0.025em] text-[#23283B] sm:text-2xl">
                    {renderOfferLabel(leadOffer)}
                  </h3>
                </div>
                <div className="mt-10 flex items-center justify-between border-t border-[#23283B]/18 pt-5">
                  <span className="text-sm font-semibold text-[#23283B]">Open the brief</span>
                  <ArrowUpRight
                    className="h-5 w-5 text-[#23283B] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                    aria-hidden="true"
                  />
                </div>
              </button>
            </MagneticCta>
          )}

          <div className="grid gap-4 lg:col-span-6">
            {secondaryOffers.map((offer, idx) => (
              <TiltCard key={offer.id}>
                <button
                  type="button"
                  data-testid={`offer-card-${offer.id}`}
                  onClick={() => onSelectOffer(offer.title)}
                  className="motion-press group flex h-full w-full items-center justify-between gap-5 rounded-[22px] bg-[#FBFAF7]/90 px-6 py-5 text-left ring-1 ring-[#23283B]/10 hover:bg-[#FBFAF7] hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23283B]"
                >
                  <div>
                    <span className="font-mono-label text-[10px] tracking-[0.14em] text-[#23283B]/72">
                      0{idx + 2}
                    </span>
                    <p className="mt-1 text-base font-semibold leading-snug text-[#23283B]">
                      {offer.title}
                      {offer.detail ? (
                        <span className="font-normal text-[#23283B]/74">: {offer.detail}</span>
                      ) : null}
                    </p>
                  </div>
                  <ArrowUpRight
                    className="h-4 w-4 shrink-0 text-[#23283B]/72 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#FF7A59]"
                    aria-hidden="true"
                  />
                </button>
              </TiltCard>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
