import { useState, type ReactNode } from 'react';
import {
  Archive,
  ArrowDown,
  Award,
  Check,
  Copy,
  Mail,
  MoonStar,
  Route,
  ShieldCheck,
  Sparkles,
  Sun,
  Wind,
} from 'lucide-react';
import { CHAPTERS, CONTACT_LINKS, type ChapterId } from '../data/world';
import {
  ACHIEVEMENTS,
  type AchievementId,
  type FlightLogState,
} from '../utils/progression';
import { AURORA_VAULT_COPY_VERBATIM, TOTAL_WISPS } from '../utils/secrets';
import { MaskedReveal } from './MaskedReveal';

interface AuroraVaultSectionProps {
  earnedAchievements: readonly AchievementId[];
  flightLog: FlightLogState;
  wispsCount: number;
  signalStormBest: number;
  schemaGuardianBest: number;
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

function renderAchievementIcon(id: AchievementId): ReactNode {
  switch (id) {
    case 'first-light':
      return <Sun className="h-4 w-4" aria-hidden="true" />;
    case 'storm-chaser':
      return <Wind className="h-4 w-4" aria-hidden="true" />;
    case 'perfect-route':
      return <Route className="h-4 w-4" aria-hidden="true" />;
    case 'gatekeeper':
      return <ShieldCheck className="h-4 w-4" aria-hidden="true" />;
    case 'lucid-dreamer':
      return <MoonStar className="h-4 w-4" aria-hidden="true" />;
    case 'archivist':
    default:
      return <Archive className="h-4 w-4" aria-hidden="true" />;
  }
}

export function AuroraVaultSection({
  earnedAchievements,
  flightLog,
  wispsCount,
  signalStormBest,
  schemaGuardianBest,
  onStartProject,
  onNavigate,
}: AuroraVaultSectionProps) {
  const [copied, setCopied] = useState(false);

  const earnedSet = new Set<AchievementId>(earnedAchievements);
  const visitedActLabels = CHAPTERS.filter((c) => flightLog.visitedActs.includes(c.id)).map(
    (c) => c.actLabel
  );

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
        <div
          data-lucid-scope="vault-card"
          className="relative overflow-hidden rounded-[32px] bg-[#FBFAF7]/92 p-7 ring-1 ring-[#F5C86B]/70 shadow-[0_24px_64px_-28px_rgba(245,200,107,0.45)] sm:p-12"
        >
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
                  <p className="mt-1 text-xs leading-relaxed text-[#23283B]/72">{item.context}</p>
                </div>
              ))}
            </div>

            {/* Badges Shelf */}
            <div
              data-testid="vault-badge-shelf"
              className="mt-10 border-t border-[#23283B]/10 pt-8"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Award className="h-4 w-4 text-[#8a620b]" aria-hidden="true" />
                  <h3 className="font-display text-lg font-bold tracking-[-0.02em] text-[#23283B]">
                    Badges
                  </h3>
                </div>
                <span className="font-mono-label text-[11px] tracking-[0.08em] text-[#23283B]/74">
                  {earnedSet.size} / {ACHIEVEMENTS.length} earned
                </span>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {ACHIEVEMENTS.map((badge) => {
                  const isEarned = earnedSet.has(badge.id);
                  return (
                    <div
                      key={badge.id}
                      data-testid={`badge-card-${badge.id}`}
                      data-earned={isEarned ? 'true' : 'false'}
                      className={`flex items-start gap-3.5 rounded-2xl p-4 ring-1 transition-colors ${
                        isEarned
                          ? 'bg-[#FFF9EB] ring-[#F5C86B]'
                          : 'bg-[#FBFAF7]/70 ring-[#23283B]/10 opacity-85'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                          isEarned
                            ? 'bg-[#F5C86B]/55 text-[#23283B]'
                            : 'bg-[#23283B]/8 text-[#23283B]/70'
                        }`}
                      >
                        {renderAchievementIcon(badge.id)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm font-semibold text-[#23283B]">{badge.title}</p>
                          <span
                            className={`font-mono-label text-[10px] font-bold tracking-[0.06em] ${
                              isEarned ? 'text-[#8a620b]' : 'text-[#23283B]/70'
                            }`}
                          >
                            {isEarned ? 'Earned' : 'Unclaimed'}
                          </span>
                        </div>
                        <p className="mt-1 text-xs leading-snug text-[#23283B]/74">
                          {badge.criteria}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Flight Log: Your visit */}
            <div
              data-testid="vault-flight-log"
              className="mt-10 border-t border-[#23283B]/10 pt-8"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <p className="font-mono-label text-[10px] tracking-[0.14em] text-[#23283B]/72">
                    Flight log
                  </p>
                  <h3 className="font-display mt-1 text-lg font-bold tracking-[-0.02em] text-[#23283B]">
                    Your visit
                  </h3>
                </div>
                <span className="font-mono-label text-[11px] text-[#23283B]/72">
                  Stored locally in this browser.
                </span>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-2xl bg-[#EAF2FF]/45 p-4 ring-1 ring-[#23283B]/8">
                  <p className="font-mono-label text-[10px] tracking-[0.1em] text-[#23283B]/72">
                    Acts visited
                  </p>
                  <p
                    data-testid="flight-log-acts"
                    className="font-display mt-1.5 text-xl font-bold tracking-[-0.02em] text-[#23283B]"
                  >
                    {flightLog.visitedActs.length} / {CHAPTERS.length}
                  </p>
                  <p className="mt-1 text-xs leading-snug text-[#23283B]/74">
                    {visitedActLabels.length > 0 ? visitedActLabels.join(', ') : 'Act I'}
                  </p>
                </div>

                <div className="rounded-2xl bg-[#EAF2FF]/45 p-4 ring-1 ring-[#23283B]/8">
                  <p className="font-mono-label text-[10px] tracking-[0.1em] text-[#23283B]/72">
                    Wisps found
                  </p>
                  <p
                    data-testid="flight-log-wisps"
                    className="font-display mt-1.5 text-xl font-bold tracking-[-0.02em] text-[#23283B]"
                  >
                    {wispsCount} / {TOTAL_WISPS}
                  </p>
                  <p className="mt-1 text-xs leading-snug text-[#23283B]/74">
                    Aurora Vault open
                  </p>
                </div>

                <div className="rounded-2xl bg-[#EAF2FF]/45 p-4 ring-1 ring-[#23283B]/8">
                  <p className="font-mono-label text-[10px] tracking-[0.1em] text-[#23283B]/72">
                    Best scores
                  </p>
                  <p
                    data-testid="flight-log-scores"
                    className="font-display mt-1.5 text-base font-bold leading-snug tracking-[-0.02em] text-[#23283B]"
                  >
                    Signal {signalStormBest} · Schema {schemaGuardianBest}
                  </p>
                  <p className="mt-1 text-xs leading-snug text-[#23283B]/74">
                    Local personal highs
                  </p>
                </div>

                <div className="rounded-2xl bg-[#EAF2FF]/45 p-4 ring-1 ring-[#23283B]/8">
                  <p className="font-mono-label text-[10px] tracking-[0.1em] text-[#23283B]/72">
                    Lucid discovered
                  </p>
                  <p
                    data-testid="flight-log-lucid"
                    className="font-display mt-1.5 text-xl font-bold tracking-[-0.02em] text-[#23283B]"
                  >
                    {flightLog.lucidDiscovered ? 'Yes' : 'Not yet'}
                  </p>
                  <p className="mt-1 text-xs leading-snug text-[#23283B]/74">
                    {flightLog.lucidDiscovered ? '↑↑↓↓←→←→BA entered' : 'Classic code still works'}
                  </p>
                </div>
              </div>
            </div>

            {/* Resume PDF slot ("soon" chip) + direct contact */}
            <div className="mt-10 flex flex-wrap items-center justify-between gap-5 border-t border-[#23283B]/10 pt-7">
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-2 rounded-full bg-[#F6E7F2] px-4 py-2 text-xs font-medium text-[#23283B]/80 ring-1 ring-[#23283B]/10">
                  <span>Resume PDF</span>
                  <span aria-hidden="true" className="text-[#23283B]/35">
                    ·
                  </span>
                  <span className="font-mono-label text-[10px] tracking-[0.08em] text-[#23283B]/72">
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
