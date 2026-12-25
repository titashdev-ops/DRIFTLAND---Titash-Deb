import type { ChapterDefinition, ChapterId } from '../data/world';
import { MagneticCta } from './MagneticCta';

interface TopBarProps {
  chapters: ChapterDefinition[];
  activeChapterId: ChapterId;
  onSelectChapter: (id: ChapterId) => void;
  onStartProject: () => void;
}

export function TopBar({
  chapters,
  activeChapterId,
  onSelectChapter,
  onStartProject,
}: TopBarProps) {
  return (
    <header
      data-motion-tier="micro"
      data-lucid-scope="header"
      className="fixed inset-x-0 top-0 z-30 h-16 border-b border-[#23283B]/8 bg-[#EAF2FF]/90"
    >
      <div className="mx-auto flex h-full max-w-[1280px] items-center justify-between gap-8 px-5 sm:px-8">
        {/* Zone 1: Single-element display wordmark */}
        <a
          href="#operator"
          data-motion-tier="micro"
          data-lucid-scope="ink"
          onClick={(event) => {
            event.preventDefault();
            onSelectChapter('operator');
          }}
          className="motion-link font-display shrink-0 whitespace-nowrap text-base font-bold tracking-[-0.03em] text-[#23283B] transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#23283B] sm:text-lg"
        >
          Driftlands
        </a>

        {/* Zone 2: 5 concise single-line nav links */}
        <nav
          aria-label="Primary chapters"
          className="hidden items-center gap-6 md:flex lg:gap-8"
        >
          {chapters.map((chapter) => {
            const isActive = chapter.id === activeChapterId;
            return (
              <a
                key={chapter.id}
                href={`#${chapter.id}`}
                data-motion-tier="micro"
                data-lucid-scope="ink"
                onClick={(event) => {
                  event.preventDefault();
                  onSelectChapter(chapter.id);
                }}
                aria-current={isActive ? 'location' : undefined}
                className={`motion-link shrink-0 whitespace-nowrap pb-0.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#23283B] ${
                  isActive
                    ? 'border-b border-[#FF7A59] text-[#23283B]'
                    : 'text-[#23283B]/72 hover:text-[#23283B]'
                }`}
              >
                {chapter.navLabel}
              </a>
            );
          })}
        </nav>

        {/* Zone 3: Single primary magnetic coral CTA */}
        <div className="shrink-0">
          <MagneticCta>
            <button
              type="button"
              onClick={onStartProject}
              className="motion-press shrink-0 whitespace-nowrap rounded-full bg-[#FF7A59] px-4 py-2 text-xs font-semibold text-[#23283B] hover:bg-[#f26846] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23283B] sm:px-5 sm:text-sm"
            >
              Start a project
            </button>
          </MagneticCta>
        </div>
      </div>
    </header>
  );
}
