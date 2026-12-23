import { useEffect, useRef, useState } from 'react';
import { getDescentDurationMs } from '../utils/flight';
import { usePrefersReducedMotion } from '../utils/usePrefersReducedMotion';
import type { WispId } from '../utils/secrets';
import { WispOrb } from './WispOrb';

interface DescentPreloaderProps {
  onComplete: () => void;
  wispCollected?: boolean;
  onCollectWisp?: (wispId: WispId) => void;
}

interface CloudParticle {
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  radius: number;
  hue: string;
  alpha: number;
  delay: number;
}

function CloudCondenseCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cx = width * 0.5;
    const cy = height * 0.5;
    const spreadX = Math.min(width * 0.52, 520);
    const spreadY = Math.min(height * 0.42, 340);
    const wordW = Math.min(width * 0.5, 360);
    const wordH = 68;
    const tones = ['251,250,247', '245,200,107', '255,225,201', '221,233,255'];

    const particles: CloudParticle[] = Array.from({ length: 64 }, (_, i) => {
      const a = (i / 64) * Math.PI * 2 + (i % 5) * 0.19;
      const dist = 0.55 + ((i * 37) % 100) / 140;
      const txNorm = ((i * 19) % 100) / 100 - 0.5;
      const tyNorm = ((i * 43) % 100) / 100 - 0.5;
      return {
        startX: cx + Math.cos(a) * spreadX * dist,
        startY: cy + Math.sin(a) * spreadY * dist,
        targetX: cx + txNorm * wordW,
        targetY: cy + tyNorm * wordH,
        radius: 6 + (i % 5) * 4.5,
        hue: tones[i % tones.length],
        alpha: 0.35 + (i % 4) * 0.13,
        delay: (i % 8) * 0.025,
      };
    });

    const startTime = performance.now();
    const duration = 1050;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const globalT = Math.min(1, elapsed / duration);
      ctx.clearRect(0, 0, width, height);

      for (const p of particles) {
        const localT = Math.max(0, Math.min(1, (globalT - p.delay) / (1 - p.delay)));
        const ease = 1 - Math.pow(1 - localT, 3);
        const x = p.startX + (p.targetX - p.startX) * ease;
        const y = p.startY + (p.targetY - p.startY) * ease;
        const r = p.radius * (1.25 - ease * 0.72);
        const fade = localT > 0.78 ? 1 - (localT - 0.78) / 0.22 : 1;

        ctx.beginPath();
        ctx.arc(x, y, Math.max(1.2, r), 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${p.hue}, ${(p.alpha * fade).toFixed(3)})`;
        ctx.fill();
      }

      if (globalT < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, width, height);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      data-testid="descent-particle-canvas"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[5]"
    />
  );
}

export function DescentPreloader({
  onComplete,
  wispCollected = false,
  onCollectWisp,
}: DescentPreloaderProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    const duration = getDescentDurationMs(prefersReducedMotion);
    const timer = window.setTimeout(() => {
      setClosing(true);
      onComplete();
    }, duration);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' || event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        setClosing(true);
        onComplete();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onComplete, prefersReducedMotion]);

  const handleSkip = () => {
    setClosing(true);
    onComplete();
  };

  return (
    <div
      data-testid="descent-preloader"
      data-motion-tier="scenic"
      style={{
        opacity: closing ? 0 : 1,
        transition: `opacity ${prefersReducedMotion ? 250 : 350}ms var(--ease-scenic)`,
        background:
          'linear-gradient(180deg, #EAF2FF 0%, #F6E7F2 56%, #FFE9D6 100%)',
      }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden"
    >
      {/* Act 0 impossible moment: cloud particles condense into the name */}
      {!prefersReducedMotion && <CloudCondenseCanvas />}

      {/* Hidden Wisp 1 in Act 0 sky */}
      {onCollectWisp && (
        <div className="absolute right-6 top-6 z-20">
          <WispOrb
            wispId="wisp-act-0"
            collected={wispCollected}
            onCollect={onCollectWisp}
          />
        </div>
      )}

      <button
        type="button"
        onClick={handleSkip}
        data-testid="descent-skip"
        aria-label="Skip intro descent and enter Driftlands"
        className="flex h-full w-full cursor-pointer flex-col items-center justify-center border-0 bg-transparent p-6 text-center focus-visible:outline-2 focus-visible:outline-offset-[-6px] focus-visible:outline-[#23283B]"
      >
        {/* Three translucent cloud layers drifting past during descent */}
        <div
          aria-hidden="true"
          className={
            prefersReducedMotion
              ? 'pointer-events-none absolute inset-x-[-10%] top-[8%] h-[42vh] rounded-[100%] bg-[#FBFAF7]/55 blur-3xl'
              : 'descent-cloud-1 pointer-events-none absolute inset-x-[-12%] top-[6%] h-[44vh] rounded-[100%] bg-[#FBFAF7]/80 blur-3xl'
          }
        />
        <div
          aria-hidden="true"
          className={
            prefersReducedMotion
              ? 'pointer-events-none absolute inset-x-[-14%] top-[34%] h-[46vh] rounded-[100%] bg-[#DDE7F5]/55 blur-3xl'
              : 'descent-cloud-2 pointer-events-none absolute inset-x-[-14%] top-[28%] h-[48vh] rounded-[100%] bg-[#FBFAF7]/88 blur-3xl'
          }
        />
        <div
          aria-hidden="true"
          className={
            prefersReducedMotion
              ? 'pointer-events-none absolute inset-x-[-10%] bottom-[-6%] h-[48vh] rounded-[100%] bg-[#FBFAF7]/75 blur-2xl'
              : 'descent-cloud-3 pointer-events-none absolute inset-x-[-10%] bottom-[-8%] h-[50vh] rounded-[100%] bg-[#FBFAF7]/92 blur-2xl'
          }
        />

        {/* Descending name lockup */}
        <div
          className={
            prefersReducedMotion
              ? 'relative z-10 flex flex-col items-center gap-3'
              : 'descent-title-motion relative z-10 flex flex-col items-center gap-3'
          }
        >
          <span className="font-mono-label text-[11px] tracking-[0.2em] text-[#23283B]/72">
            Act 0 · Descent
          </span>
          <span className="font-display text-4xl font-bold tracking-[-0.03em] text-[#23283B] sm:text-6xl">
            Titash Deb
          </span>
          <span className="text-sm font-medium tracking-[0.02em] text-[#23283B]/80 sm:text-base">
            AI-native product builder
          </span>
        </div>

        <span className="font-mono-label relative z-10 mt-14 text-[11px] tracking-[0.14em] text-[#23283B]/72">
          Click anywhere to enter
        </span>
      </button>
    </div>
  );
}
