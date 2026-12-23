import { useEffect, useRef } from 'react';
import { usePrefersReducedMotion } from '../utils/usePrefersReducedMotion';

interface LucidEffectsLayerProps {
  lucidMode: boolean;
  rippleTrigger: number;
}

interface DustMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

const STARDUST_COLORS = ['#7FD8BE', '#A78BFA', '#F5C86B', '#EAF2FF'];

/**
 * - Renders soft mint/lavender aurora ribbons when Lucid Mode is active.
 * - Renders a lightweight cursor stardust trail canvas strictly in Lucid Mode.
 * - Renders a gentle full-viewport aurora ripple when Lumen reaches 100.
 * - All trails and ripples disable completely under prefers-reduced-motion.
 */
export function LucidEffectsLayer({ lucidMode, rippleTrigger }: LucidEffectsLayerProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const motesRef = useRef<DustMote[]>([]);

  // Lightweight cursor stardust trail strictly in Lucid Mode with motion enabled.
  // Pauses rAF automatically when no motes are alive or tab is hidden.
  useEffect(() => {
    if (!lucidMode || prefersReducedMotion) {
      motesRef.current = [];
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(window.innerWidth * dpr);
      canvas.height = Math.round(window.innerHeight * dpr);
    };
    resize();
    window.addEventListener('resize', resize, { passive: true });

    let rafId = 0;
    let prev = performance.now();
    let lastSpawn = 0;

    const ensureLoop = () => {
      if (rafId !== 0 || document.hidden) return;
      prev = performance.now();
      rafId = window.requestAnimationFrame(tick);
    };

    const tick = (now: number) => {
      rafId = 0;
      if (document.hidden) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - prev) / 1000));
      prev = now;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

        const next: DustMote[] = [];
        for (const m of motesRef.current) {
          m.life += dt;
          if (m.life < m.maxLife) {
            m.x += m.vx * dt;
            m.y += m.vy * dt;
            const alpha = Math.max(0, 1 - m.life / m.maxLife);
            ctx.globalAlpha = alpha * 0.85;
            ctx.fillStyle = m.color;
            ctx.beginPath();
            ctx.arc(m.x, m.y, m.size * (0.4 + 0.6 * alpha), 0, Math.PI * 2);
            ctx.fill();
            next.push(m);
          }
        }
        ctx.globalAlpha = 1;
        motesRef.current = next;
      }
      if (motesRef.current.length > 0) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const handlePointerMove = (event: PointerEvent) => {
      if (document.hidden) return;
      const now = performance.now();
      if (now - lastSpawn < 18) return;
      lastSpawn = now;

      const count = event.pointerType === 'touch' ? 2 : 1;
      for (let i = 0; i < count; i += 1) {
        if (motesRef.current.length > 90) {
          motesRef.current.shift();
        }
        motesRef.current.push({
          x: event.clientX + (Math.random() - 0.5) * 10,
          y: event.clientY + (Math.random() - 0.5) * 10,
          vx: (Math.random() - 0.5) * 28,
          vy: -14 - Math.random() * 26,
          size: 1.8 + Math.random() * 3.0,
          color: STARDUST_COLORS[Math.floor(Math.random() * STARDUST_COLORS.length)] ?? '#7FD8BE',
          life: 0,
          maxLife: 0.65 + Math.random() * 0.45,
        });
      }
      ensureLoop();
    };

    const handleVisibility = () => {
      if (document.hidden && rafId !== 0) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      } else if (!document.hidden && motesRef.current.length > 0) {
        ensureLoop();
      }
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', handlePointerMove);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [lucidMode, prefersReducedMotion]);

  return (
    <>
      {/* Mint/lavender aurora ribbons (visible behind DOM in Lucid Mode across desktop + mobile) */}
      {lucidMode && (
        <div
          aria-hidden="true"
          data-testid="lucid-aurora-ribbons"
          className="pointer-events-none fixed inset-0 z-[1] overflow-hidden"
        >
          <div
            className={`absolute -top-24 left-[-12%] h-[46vh] w-[124%] rounded-[100%] opacity-42 blur-3xl ${
              prefersReducedMotion ? '' : 'lucid-ribbon-a'
            }`}
            style={{
              background:
                'linear-gradient(100deg, rgba(127,216,190,0.52) 0%, rgba(167,139,250,0.55) 48%, rgba(20,26,51,0) 86%)',
            }}
          />
          <div
            className={`absolute top-[18%] right-[-14%] h-[42vh] w-[112%] rounded-[100%] opacity-34 blur-3xl ${
              prefersReducedMotion ? '' : 'lucid-ribbon-b'
            }`}
            style={{
              background:
                'linear-gradient(250deg, rgba(167,139,250,0.56) 0%, rgba(127,216,190,0.44) 52%, rgba(20,26,51,0) 88%)',
            }}
          />
        </div>
      )}

      {/* Cursor stardust trail canvas (disabled under prefers-reduced-motion) */}
      {lucidMode && !prefersReducedMotion && (
        <canvas
          ref={canvasRef}
          data-testid="lucid-stardust-canvas"
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-40"
        />
      )}

      {/* Gentle aurora ripple when Lumen meter hits 100 */}
      {rippleTrigger > 0 && !prefersReducedMotion && (
        <div
          key={rippleTrigger}
          data-testid="aurora-lumen-ripple"
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[35] flex items-center justify-center overflow-hidden"
        >
          <div className="aurora-ripple-wave h-64 w-64 rounded-full border-2 border-[#7FD8BE]/70 bg-[#A78BFA]/10" />
        </div>
      )}
    </>
  );
}
