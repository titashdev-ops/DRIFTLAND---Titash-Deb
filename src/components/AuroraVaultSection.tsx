import { useState } from 'react';
import { ArrowDown, Check, Copy, Mail, Sparkles } from 'lucide-react';
import { CONTACT_LINKS, type ChapterId } from '../data/world';
import { AURORA_VAULT_COPY_VERBATIM } from '../utils/secrets';
import { MaskedReveal } from './MaskedReveal';

interface AuroraVaultSectionProps {
  onStartProject: () => void;
  onNavigate: (id: ChapterId) => void;
}

const SUPPORT_NUMBERS = [
  {
    value: '220–250',
    label: 'Enterprise cases / month',
    context: 'Autodesk · Nov 2024–Sep 2025',
  },
  {
    value: '10',
    label: 'Milestones',
    context: '2012–2026',
  },
  {
    value: '3',
    label: 'Regulated domains',
    context: 'Healthcare · Finance · CAD',
  },
];

export function AuroraVaultSection({ onStartProject, onNavigate }: AuroraVaultSectionProps) {
  const [copied, setCopied] = useState(false);

  const handleCopyEmail = async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(CONTACT_LINKS.email);
      } else {
        const helper = document.createElement('textarea');
        helper.value = CONTACT_LINKS.email;
        helper.setAttribute('readonly', '');
        helper.style.position = 'absolute';
        helper.style.left = '-9999px';
        document.body.appendChild(helper);
        helper.select();
        document.execCommand('copy');
        document.body.removeChild(helper);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section
      id="aurora-vault"
      data-testid="aurora-vault-section"
      aria-labelledby="heading-aurora-vault"
      className="relative z-10 scroll-mt-16 py-24 sm:py-28"
    >
      <div className="mx-auto max-w-[1280px] px-5 sm:px-8">
        <div className="vault-card relative overflow-hidden rounded-[32px] bg-[#FBFAF7]/92 p-7 ring-1 ring-[#F5C86B]/70 shadow-[0_24px_64px_-28px_rgba(245,200,107,0.45)] sm:p-12">
          {/* Soft aurora sheen across top corner */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-20 -right-16 h-64 w-64 rounded-full opacity-45 blur-3xl"
            style={{
              background:
                'radial-gradient(circle, rgba(127,216,190,0.75) 0%, rgba(167,139,250,0.45) 55%, rgba(245,200,107,0) 78%)',
            }}
          />

          <div className="relative z-10">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="font-mono-label inline-flex items-center gap-2 rounded-full bg-[#F5C86B]/45 px-3.5 py-1.5 text-[11px] font-bold tracking-[0.12em] text-[#23283B] ring-1 ring-[#23283B]/10">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Vault · 5/5 wisps</span>
              </span>
              <span className="font-mono-label text-[11px] tracking-[0.12em] text-[#23283B]/74">
                Aurora Vault
              </span>
            </div>

            <h2
              id="heading-aurora-vault"
              className="font-display mt-5 text-[clamp(1.9rem,3.8vw,3.1rem)] font-bold leading-[1.08] tracking-[-0.03em] text-[#23283B]"
            >
              <MaskedReveal delay={0} splitLines weightShift maxWordsPerLine={2}>
                Aurora Vault
              </MaskedReveal>
            </h2>

            <p
              data-testid="aurora-vault-verbatim"
              className="mt-5 max-w-[66ch] text-pretty text-base leading-[1.82] text-[#23283B]/86 sm:text-[17px]"
            >
              {AURORA_VAULT_COPY_VERBATIM}
            </p>

            {/* Real operational support numbers */}
            <div className="mt-10 grid gap-4 sm:grid-cols-3">
              {SUPPORT_NUMBERS.map((item) => (
                <div
                  key={item.label}
                  className="rounded-2xl bg-[#EAF2FF]/65 p-5 ring-1 ring-[#23283B]/8"
                >
                  <p className="font-display text-2xl font-bold tracking-[-0.03em] text-[#23283B] sm:text-3xl">
                    {item.value}
                  </p>
                  <p className="mt-1.5 text-sm font-semibold text-[#23283B]">{item.label}</p>
                  <p className="mt-1 text-xs leading-relaxed text-[#23283B]/66">{item.context}</p>
                </div>
              ))}
            </div>

            {/* Resume PDF slot ("soon" chip) + direct contact */}
            <div className="mt-10 flex flex-wrap items-center justify-between gap-5 border-t border-[#23283B]/10 pt-7">
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-2 rounded-full bg-[#F6E7F2] px-4 py-2 text-xs font-medium text-[#23283B]/80 ring-1 ring-[#23283B]/10">
                  <span>Resume PDF</span>
                  <span aria-hidden="true" className="text-[#23283B]/35">
                    ·
                  </span>
                  <span className="font-mono-label text-[10px] tracking-[0.08em] text-[#23283B]/66">
                    soon
                  </span>
                </span>

                <a
                  href={`mailto:${CONTACT_LINKS.email}?subject=Resume%20and%20vault%20notes`}
                  data-motion-tier="micro"
                  className="motion-press inline-flex min-h-[40px] items-center gap-2 rounded-full bg-[#23283B] px-5 py-2 text-xs font-semibold text-[#FBFAF7] hover:opacity-88 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23283B]"
                >
                  <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{CONTACT_LINKS.email}</span>
                </a>

                <button
                  type="button"
                  data-motion-tier="micro"
                  onClick={handleCopyEmail}
                  aria-label="Copy email address"
                  className="motion-press inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#EAF2FF] px-3.5 py-2 text-xs font-medium text-[#23283B] ring-1 ring-[#23283B]/10 hover:bg-[#dde7f5]"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  data-motion-tier="micro"
                  onClick={onStartProject}
                  className="motion-press inline-flex min-h-[42px] items-center rounded-full bg-[#FF7A59] px-6 py-2 text-sm font-semibold text-[#23283B] hover:bg-[#f26846] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23283B]"
                >
                  Start a project
                </button>
                <button
                  type="button"
                  data-motion-tier="micro"
                  onClick={() => onNavigate('credits')}
                  className="motion-link gap-1.5 pb-0.5 text-sm font-medium text-[#23283B]/80 hover:text-[#23283B]"
                >
                  <span>Credits</span>
                  <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
