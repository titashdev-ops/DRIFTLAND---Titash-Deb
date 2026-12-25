import { ISLAND_ASSETS } from '../../data/world';

interface MobileParallaxSkyProps {
  scrollProgress: number;
}

/**
 * Lightweight 2.5D parallax cloud + floating island fallback for mobile and coarse pointers.
 * Zero Three.js / WebGL bundle or GPU cost.
 */
export function MobileParallaxSky({ scrollProgress }: MobileParallaxSkyProps) {
  const p = Math.max(0, Math.min(1, scrollProgress));

  return (
    <div
      data-testid="mobile-parallax-sky"
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      {/* Drifting pastel cloud banks */}
      <div
        className="absolute -left-20 top-[14%] h-44 w-72 rounded-full bg-[#FBFAF7]/72 blur-2xl"
        style={{ transform: `translate3d(${p * 32}px, ${-p * 90}px, 0)` }}
      />
      <div
        className="absolute -right-24 top-[42%] h-52 w-80 rounded-full bg-[#F6E7F2]/68 blur-2xl"
        style={{ transform: `translate3d(${-p * 28}px, ${-p * 120}px, 0)` }}
      />
      <div
        className="absolute left-[10%] bottom-[8%] h-48 w-80 rounded-full bg-[#FFE9D6]/62 blur-2xl"
        style={{ transform: `translate3d(${p * 20}px, ${-p * 75}px, 0)` }}
      />

      {/* Soft translucent island silhouettes drifting at distinct parallax depths */}
      <img
        src={ISLAND_ASSETS.builder}
        alt=""
        referrerPolicy="no-referrer"
        onError={(event) => {
          event.currentTarget.style.display = 'none';
        }}
        className="absolute -right-12 top-[24%] w-40 rounded-3xl opacity-22 mix-blend-multiply"
        style={{ transform: `translate3d(0, ${-p * 140}px, 0)` }}
      />
      <img
        src={ISLAND_ASSETS.systems}
        alt=""
        referrerPolicy="no-referrer"
        onError={(event) => {
          event.currentTarget.style.display = 'none';
        }}
        className="absolute -left-12 top-[62%] w-44 rounded-3xl opacity-20 mix-blend-multiply"
        style={{ transform: `translate3d(0, ${-p * 190}px, 0)` }}
      />
    </div>
  );
}
