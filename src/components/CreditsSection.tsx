import { useState } from 'react';
import { ArrowUpRight, Check, Copy } from 'lucide-react';
import { CONTACT_LINKS } from '../data/world';
import { MaskedReveal } from './MaskedReveal';
import { MagneticCta } from './MagneticCta';
import { trackFunnelEvent } from '../utils/analytics';

interface CreditsSectionProps {
  onStartProject: () => void;
}

export function CreditsSection({ onStartProject }: CreditsSectionProps) {
  const [copied, setCopied] = useState(false);

  const handleCopyEmail = async () => {
    trackFunnelEvent('contact_click', { channel: 'copy_email', location: 'credits' });
    let ok = false;
    if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(CONTACT_LINKS.email);
        ok = true;
      } catch {
        // Fall through to execCommand fallback
      }
    }
    if (!ok) {
      try {
        const helper = document.createElement('textarea');
        helper.value = CONTACT_LINKS.email;
        helper.setAttribute('readonly', '');
        helper.style.position = 'fixed';
        helper.style.left = '-9999px';
        helper.style.top = '0';
        document.body.appendChild(helper);
        helper.focus();
        helper.select();
        ok = document.execCommand('copy');
        document.body.removeChild(helper);
      } catch {
        ok = false;
      }
    }
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    }
  };

  return (
    <footer
      id="credits"
      aria-labelledby="heading-credits"
      className="relative z-10 scroll-mt-16 pt-20 pb-28 sm:pt-24 sm:pb-24"
    >
      <div className="mx-auto max-w-[1280px] px-5 sm:px-8">
        <div className="max-w-4xl rounded-[30px] bg-[#FBFAF7]/88 px-7 py-12 ring-1 ring-[#23283B]/8 sm:px-14 sm:py-14">
          <div className="grid gap-12 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-7">
              <MaskedReveal delay={0.08}>
                <p className="font-mono-label text-[11px] tracking-[0.16em] text-[#23283B]/74">
                  Credits · 0 m
                </p>
              </MaskedReveal>

              <h2
                id="heading-credits"
                className="font-display mt-4 text-[clamp(2.1rem,4.5vw,3.6rem)] font-bold leading-[1.06] tracking-[-0.03em] text-[#23283B]"
              >
                <MaskedReveal delay={0} splitLines weightShift maxWordsPerLine={2}>
                  Say hello
                </MaskedReveal>
              </h2>

              <MaskedReveal delay={0.12} className="mt-5">
                <p className="max-w-[50ch] text-base leading-[1.7] text-[#23283B]/76">
                  Prototype spikes, architecture reviews, workflow builds. Email is the fastest route.
                </p>
              </MaskedReveal>

              {/* Visible email + copy control */}
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <a
                  href={`mailto:${CONTACT_LINKS.email}`}
                  onClick={() => trackFunnelEvent('contact_click', { channel: 'email', location: 'credits' })}
                  data-motion-tier="micro"
                  className="motion-link font-mono-label text-sm font-bold text-[#23283B] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#23283B] sm:text-base"
                >
                  {CONTACT_LINKS.email}
                </a>
                <button
                  type="button"
                  data-motion-tier="micro"
                  onClick={handleCopyEmail}
                  aria-label="Copy email address titashdev@gmail.com"
                  className="motion-press inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#EAF2FF] px-3.5 py-1.5 text-xs font-medium text-[#23283B] ring-1 ring-[#23283B]/10 hover:bg-[#dde7f5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23283B]"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#23283B]" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5 text-[#23283B]/75" aria-hidden="true" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>

              <div className="mt-8">
                <MagneticCta>
                  <button
                    type="button"
                    onClick={onStartProject}
                    className="motion-press inline-flex shrink-0 items-center whitespace-nowrap rounded-full bg-[#FF7A59] px-7 py-3.5 text-sm font-semibold text-[#23283B] hover:bg-[#f26846] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23283B]"
                  >
                    Start a project
                  </button>
                </MagneticCta>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="space-y-5 border-t border-[#23283B]/10 pt-7 lg:border-t-0 lg:border-l lg:pl-10 lg:pt-0">
                <div>
                  <p className="font-mono-label text-[11px] tracking-[0.12em] text-[#23283B]/74">
                    Profiles
                  </p>
                  <ul className="mt-4 space-y-3">
                    <li>
                      <a
                        href={CONTACT_LINKS.githubUrl}
                        target="_blank"
                        rel="noreferrer"
                        onClick={() => trackFunnelEvent('contact_click', { channel: 'github', location: 'credits' })}
                        data-motion-tier="micro"
                        className="motion-link gap-2 pb-0.5 text-sm font-medium text-[#23283B] hover:text-[#23283B]/70 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#23283B] sm:text-base"
                      >
                        <span>{CONTACT_LINKS.githubDisplay}</span>
                        <ArrowUpRight className="h-4 w-4 text-[#23283B]/72" aria-hidden="true" />
                      </a>
                    </li>
                    <li>
                      <a
                        href={CONTACT_LINKS.linkedinUrl}
                        target="_blank"
                        rel="noreferrer"
                        onClick={() => trackFunnelEvent('contact_click', { channel: 'linkedin', location: 'credits' })}
                        data-motion-tier="micro"
                        className="motion-link gap-2 pb-0.5 text-sm font-medium text-[#23283B] hover:text-[#23283B]/70 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#23283B] sm:text-base"
                      >
                        <span>{CONTACT_LINKS.linkedinDisplay}</span>
                        <ArrowUpRight className="h-4 w-4 text-[#23283B]/72" aria-hidden="true" />
                      </a>
                    </li>
                    <li className="pt-1">
                      {CONTACT_LINKS.calendarUrl ? (
                        <a
                          href={CONTACT_LINKS.calendarUrl}
                          target="_blank"
                          rel="noreferrer"
                          onClick={() => trackFunnelEvent('contact_click', { channel: 'calendar', location: 'credits' })}
                          data-motion-tier="micro"
                          className="motion-link gap-2 pb-0.5 text-sm font-medium text-[#23283B] hover:text-[#23283B]/70 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#23283B] sm:text-base"
                        >
                          <span>Book a call</span>
                          <ArrowUpRight className="h-4 w-4 text-[#23283B]/72" aria-hidden="true" />
                        </a>
                      ) : (
                        <span
                          data-testid="calendar-soon-chip"
                          className="inline-flex items-center gap-1.5 rounded-full bg-[#EAF2FF] px-3 py-1 font-mono-label text-[11px] text-[#23283B]/78 ring-1 ring-[#23283B]/10"
                        >
                          <span>Calendar link</span>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#23283B]/72">soon</span>
                        </span>
                      )}
                    </li>
                  </ul>
                </div>

                <p className="pt-4 text-xs leading-relaxed text-[#23283B]/72">
                  Driftlands · Titash Deb. Static under reduced motion.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
