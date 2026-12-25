import { Sparkles, Volume2, VolumeX } from 'lucide-react';
import type { ChapterDefinition, ChapterId } from '../data/world';
import { clampLumen } from '../utils/flight';
import { resolveNearestUncollectedWispTarget } from '../utils/progression';
import type { WispId } from '../utils/secrets';

interface AltitudeRailProps {
  chapters: ChapterDefinition[];
  activeChapterId: ChapterId;
  scrollProgress: number;
  lumen: number;
  collectedWisps: readonly WispId[];
  vaultUnlocked: boolean;
  lucidMode: boolean;
  soundEnabled: boolean;
  onSelectChapter: (id: ChapterId) => void;
  onSelectVault: () => void;
  onExitLucid: () => void;
  onToggleSound: () => void;
}

export function AltitudeRail({
  chapters,
  activeChapterId,
  scrollProgress,
  lumen,
  collectedWisps,
  vaultUnlocked,
  lucidMode,
  soundEnabled,
  onSelectChapter,
  onSelectVault,
  onExitLucid,
  onToggleSound,
}: AltitudeRailProps) {
  const safeLumen = clampLumen(lumen);
  const clampedProgress = Math.max(0, Math.min(1, scrollProgress));
  const isFullLumen = safeLumen >= 100;
  const compassTarget = resolveNearestUncollectedWispTarget(activeChapterId, collectedWisps);
  const compassAriaLabel = compassTarget
    ? compassTarget.direction === 'here'
      ? `Wisp compass: uncollected wisp in ${compassTarget.targetActLabel}`
      : `Wisp compass: scroll ${compassTarget.direction} to ${compassTarget.targetActLabel} for nearest uncollected wisp`
    : undefined;

  return (
    <>
      {/* Desktop right-edge Altitude rail */}
      <aside
        aria-label="Altitude navigation rail"
        data-testid="altitude-rail-desktop"
        className="fixed right-5 top-1/2 z-30 hidden -translate-y-1/2 flex-col items-center gap-5 md:flex lg:right-7"
      >
        {/* Scroll flight track & chapter dots */}
        <nav aria-label="Chapter altitude markers" className="relative flex flex-col items-center gap-4 py-1">
          <div
            aria-hidden="true"
            className={`absolute inset-y-2 left-1/2 w-px -translate-x-1/2 ${
              lucidMode ? 'bg-[#EAF2FF]/20' : 'bg-[#23283B]/14'
            }`}
          />
          <div
            aria-hidden="true"
            className={`absolute top-2 left-1/2 w-px -translate-x-1/2 origin-top transition-transform duration-150 ${
              lucidMode ? 'bg-[#7FD8BE]/80' : 'bg-[#23283B]/58'
            }`}
            style={{
              height: 'calc(100% - 16px)',
              transform: `translateX(-50%) scaleY(${clampedProgress})`,
            }}
          />

          {chapters.map((chapter) => {
            const isActive = chapter.id === activeChapterId;
            return (
              <button
                key={chapter.id}
                type="button"
                onClick={() => onSelectChapter(chapter.id)}
                aria-label={`Jump to ${chapter.actLabel}: ${chapter.title}`}
                aria-current={isActive ? 'true' : undefined}
                className="group relative z-10 flex h-8 w-8 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23283B]"
              >
                <span
                  className={`block rounded-full transition-all duration-200 ${
                    isActive
                      ? 'h-3 w-3 bg-[#FF7A59] ring-4 ring-[#FF7A59]/22'
                      : lucidMode
                      ? 'h-2 w-2 bg-[#141A33] ring-1 ring-[#EAF2FF]/50 group-hover:scale-125 group-hover:ring-[#7FD8BE]'
                      : 'h-2 w-2 bg-[#FBFAF7] ring-1 ring-[#23283B]/36 group-hover:scale-125 group-hover:ring-[#23283B]'
                  }`}
                />
                <span className="pointer-events-none absolute right-9 flex items-center gap-2 whitespace-nowrap rounded-md bg-[#FBFAF7]/96 px-2.5 py-1 text-[11px] font-medium text-[#23283B] opacity-0 shadow-sm ring-1 ring-[#23283B]/8 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100">
                  <span className="font-mono-label text-[10px] text-[#23283B]/72">
                    {chapter.actLabel}
                  </span>
                  <span>{chapter.title}</span>
                </span>
              </button>
            );
          })}

          {/* Gold dot unlocked when all 5/5 wisps open the Aurora Vault */}
          {vaultUnlocked && (
            <button
              type="button"
              onClick={onSelectVault}
              data-testid="rail-aurora-vault-dot"
              aria-label="Jump to Aurora Vault"
              className="group relative z-10 flex h-8 w-8 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5C86B]"
            >
              <span className="block h-3 w-3 rounded-full bg-[#F5C86B] shadow-[0_0_12px_rgba(245,200,107,0.9)] ring-4 ring-[#F5C86B]/28 transition-transform duration-200 group-hover:scale-125" />
              <span className="pointer-events-none absolute right-9 flex items-center gap-1.5 whitespace-nowrap rounded-md bg-[#FBFAF7]/96 px-2.5 py-1 text-[11px] font-semibold text-[#23283B] opacity-0 shadow-sm ring-1 ring-[#F5C86B]/60 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100">
                <Sparkles className="h-3 w-3 text-[#8a620b]" aria-hidden="true" />
                <span>Aurora Vault</span>
              </span>
            </button>
          )}
        </nav>

        {/* Subtle gold Wisp Compass needle pointing toward nearest uncollected wisp */}
        {compassTarget && (
          <button
            type="button"
            onClick={() => onSelectChapter(compassTarget.targetChapterId)}
            data-testid="wisp-compass"
            data-direction={compassTarget.direction}
            data-target-act={compassTarget.targetChapterId}
            aria-label={compassAriaLabel}
            className={`group relative flex h-9 w-9 items-center justify-center rounded-full ring-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5C86B] ${
              lucidMode
                ? 'bg-[#141A33]/80 text-[#F5C86B] ring-[#F5C86B]/45 hover:bg-[#1C2548]'
                : 'bg-[#FBFAF7]/88 text-[#8a620b] ring-[#F5C86B]/75 hover:bg-[#FFF9EB]'
            }`}
          >
            {compassTarget.direction === 'here' ? (
              <span
                aria-hidden="true"
                className="flex h-4 w-4 items-center justify-center"
              >
                <span className="h-2.5 w-2.5 rotate-45 rounded-[2px] bg-[#F5C86B] ring-2 ring-[#8a620b]/45" />
              </span>
            ) : (
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className={`h-4 w-4 transition-transform duration-300 ${
                  compassTarget.direction === 'down' ? 'rotate-180' : 'rotate-0'
                }`}
              >
                <path
                  d="M12 3.5L16.2 14.5L12 12.1L7.8 14.5L12 3.5Z"
                  fill="#F5C86B"
                  stroke="#8a620b"
                  strokeWidth="1.25"
                  strokeLinejoin="round"
                />
                <circle cx="12" cy="17.5" r="1.4" fill="currentColor" opacity="0.65" />
              </svg>
            )}
            <span className="pointer-events-none absolute right-10 flex items-center gap-1.5 whitespace-nowrap rounded-md bg-[#FBFAF7]/96 px-2.5 py-1 text-[11px] font-medium text-[#23283B] opacity-0 shadow-sm ring-1 ring-[#F5C86B]/70 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100">
              <span className="font-mono-label text-[10px] font-bold text-[#8a620b]">
                {compassTarget.uncollectedCount} left
              </span>
              <span>
                {compassTarget.direction === 'here'
                  ? `Wisp in ${compassTarget.targetActLabel}`
                  : `Nearest wisp · ${compassTarget.targetActLabel}`}
              </span>
            </span>
          </button>
        )}

        {/* Lumen meter (0–100: scroll + wisps + games) */}
        <div
          className="flex flex-col items-center gap-1.5"
          aria-label={`Lumen meter: ${safeLumen} out of 100`}
          data-testid="lumen-meter"
          data-full={isFullLumen ? 'true' : 'false'}
        >
          <div
            className={`relative h-16 w-1.5 overflow-hidden rounded-full ring-1 transition-shadow ${
              lucidMode
                ? 'bg-[#EAF2FF]/15 ring-[#EAF2FF]/25'
                : 'bg-[#23283B]/10 ring-[#23283B]/12'
            } ${isFullLumen ? 'shadow-[0_0_14px_rgba(127,216,190,0.85)]' : ''}`}
          >
            <div
              className={`absolute inset-x-0 bottom-0 rounded-full transition-all duration-300 ${
                isFullLumen
                  ? 'bg-gradient-to-t from-[#F5C86B] via-[#7FD8BE] to-[#A78BFA]'
                  : 'bg-[#F5C86B]'
              }`}
              style={{ height: `${safeLumen}%` }}
            />
          </div>
          <span
            data-lucid-scope="ink"
            className={`font-mono-label text-[10px] tracking-[0.06em] ${
              lucidMode ? 'text-[#EAF2FF]/90' : 'text-[#23283B]/82'
            }`}
          >
            {safeLumen}
          </span>
          <span
            data-lucid-scope="ink"
            className={`font-mono-label text-[9px] tracking-[0.12em] ${
              lucidMode ? 'text-[#EAF2FF]/80' : 'text-[#23283B]/78'
            }`}
          >
            Lumen
          </span>
        </div>

        {/* Off-by-default WebAudio ambient pad + chime toggle */}
        <button
          type="button"
          onClick={onToggleSound}
          aria-pressed={soundEnabled}
          aria-label={soundEnabled ? 'Mute ambient sound' : 'Enable ambient sound'}
          data-testid="sound-toggle-desktop"
          className={`flex h-9 w-9 items-center justify-center rounded-full ring-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23283B] ${
            soundEnabled
              ? lucidMode
                ? 'bg-[#7FD8BE] text-[#141A33] ring-[#7FD8BE]'
                : 'bg-[#23283B] text-[#FBFAF7] ring-[#23283B]'
              : lucidMode
              ? 'bg-[#141A33]/75 text-[#EAF2FF]/80 ring-[#EAF2FF]/24 hover:text-[#EAF2FF]'
              : 'bg-[#FBFAF7]/82 text-[#23283B]/72 ring-[#23283B]/14 hover:text-[#23283B]'
          }`}
        >
          {soundEnabled ? (
            <Volume2 className="h-4 w-4" aria-hidden="true" />
          ) : (
            <VolumeX className="h-4 w-4" aria-hidden="true" />
          )}
        </button>

        {/* Subtle Lucid Mode exit pill when active */}
        {lucidMode && (
          <button
            type="button"
            onClick={onExitLucid}
            data-testid="exit-lucid-button"
            className="font-mono-label rounded-full bg-[#1C2548]/90 px-2.5 py-1 text-[9px] tracking-[0.08em] text-[#7FD8BE] ring-1 ring-[#7FD8BE]/45 transition-colors hover:bg-[#7FD8BE] hover:text-[#141A33]"
          >
            Esc
          </button>
        )}
      </aside>

      {/* Mobile bottom chapter dots + vault gold dot + sound toggle + lumen */}
      <nav
        aria-label="Chapter altitude markers"
        data-testid="altitude-rail-mobile"
        data-lucid-scope="surface"
        className={`fixed inset-x-0 bottom-0 z-30 flex min-h-[52px] items-center justify-between border-t px-1.5 transition-colors md:hidden ${
          lucidMode
            ? 'border-[#EAF2FF]/16 bg-[#141A33]/94'
            : 'border-[#23283B]/10 bg-[#FBFAF7]/94'
        }`}
      >
        <div className="flex items-center">
          {chapters.map((chapter) => {
            const isActive = chapter.id === activeChapterId;
            return (
              <button
                key={chapter.id}
                type="button"
                onClick={() => onSelectChapter(chapter.id)}
                aria-label={`Jump to ${chapter.actLabel}: ${chapter.title}`}
                aria-current={isActive ? 'true' : undefined}
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-[#23283B]"
              >
                <span
                  className={`block rounded-full transition-all duration-200 ${
                    isActive
                      ? 'h-2.5 w-2.5 bg-[#FF7A59] ring-4 ring-[#FF7A59]/22'
                      : lucidMode
                      ? 'h-2 w-2 bg-[#EAF2FF]/45'
                      : 'h-2 w-2 bg-[#23283B]/28'
                  }`}
                />
              </button>
            );
          })}
          {vaultUnlocked && (
            <button
              type="button"
              onClick={onSelectVault}
              aria-label="Jump to Aurora Vault"
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-[#23283B]"
            >
              <span className="block h-2.5 w-2.5 rounded-full bg-[#F5C86B] shadow-[0_0_8px_rgba(245,200,107,0.9)]" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1 pr-1.5">
          {compassTarget && (
            <button
              type="button"
              onClick={() => onSelectChapter(compassTarget.targetChapterId)}
              data-testid="wisp-compass-mobile"
              data-direction={compassTarget.direction}
              aria-label={compassAriaLabel}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-[#F5C86B]"
            >
              {compassTarget.direction === 'here' ? (
                <span className="h-2.5 w-2.5 rotate-45 rounded-[2px] bg-[#F5C86B] ring-1 ring-[#8a620b]" />
              ) : (
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className={`h-4 w-4 transition-transform duration-300 ${
                    compassTarget.direction === 'down' ? 'rotate-180' : 'rotate-0'
                  }`}
                >
                  <path
                    d="M12 4L16 14.5L12 12.2L8 14.5L12 4Z"
                    fill="#F5C86B"
                    stroke="#8a620b"
                    strokeWidth="1.25"
                    strokeLinejoin="round"
                  />
                </svg>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={onToggleSound}
            aria-pressed={soundEnabled}
            aria-label={soundEnabled ? 'Mute ambient sound' : 'Enable ambient sound'}
            data-testid="sound-toggle-mobile"
            className={`flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-[#23283B] ${
              soundEnabled
                ? lucidMode
                  ? 'bg-[#7FD8BE] text-[#141A33] ring-1 ring-[#7FD8BE]'
                  : 'bg-[#23283B] text-[#FBFAF7] ring-1 ring-[#23283B]'
                : lucidMode
                ? 'bg-transparent text-[#EAF2FF]/80'
                : 'bg-transparent text-[#23283B]/72'
            }`}
          >
            {soundEnabled ? (
              <Volume2 className="h-4 w-4" aria-hidden="true" />
            ) : (
              <VolumeX className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
          <span
            data-lucid-scope="ink"
            aria-label={`Lumen ${safeLumen} of 100`}
            className={`font-mono-label whitespace-nowrap text-[11px] ${
              lucidMode ? 'text-[#EAF2FF]/88' : 'text-[#23283B]/80'
            }`}
          >
            <span className="hidden min-[430px]:inline">Lumen </span>
            {safeLumen}/100
          </span>
        </div>
      </nav>
    </>
  );
}
