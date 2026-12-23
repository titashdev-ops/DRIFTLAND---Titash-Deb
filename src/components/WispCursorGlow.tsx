import { useEffect, useRef } from 'react';
import { computeWispGlowProximity } from '../utils/motionSystem';
import { usePrefersReducedMotion } from '../utils/usePrefersReducedMotion';

/**
 * MICRO tier pointer aura: gains a soft golden glow near uncollected wisps.
 * Transform/opacity only; desktop fine pointer + non-reduced-motion only.
 */
export function WispCursorGlow() {
  const prefersReducedMotion = usePrefersReducedMotion();
  const auraRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = auraRef.current;
    if (!el || prefersReducedMotion) return;
    if (window.matchMedia('(pointer: coarse)').matches) return;

    let rafId = 0;
    let pointerX = -999;
    let pointerY = -999;
    let pending = false;

    const update = () => {
      pending = false;
      rafId = 0;
      if (document.hidden) {
        el.style.opacity = '0';
        return;
      }

      const wisps = document.querySelectorAll<HTMLElement>(
        '[data-testid^="wisp-orb-"][data-collected="false"]'
      );
      let maxIntensity = 0;
      for (let i = 0; i < wisps.length; i += 1) {
        const rect = wisps[i].getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;
        const dist = Math.hypot(
          pointerX - (rect.left + rect.width * 0.5),
          pointerY - (rect.top + rect.height * 0.5)
        );
        const prox = computeWispGlowProximity(dist, 190);
        if (prox > maxIntensity) maxIntensity = prox;
      }

      el.style.transform = `translate3d(${(pointerX - 70).toFixed(1)}px, ${(pointerY - 70).toFixed(1)}px, 0) scale(${(0.7 + maxIntensity * 0.45).toFixed(3)})`;
      el.style.opacity = (maxIntensity * 0.72).toFixed(3);
    };

    const handleMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      pointerX = event.clientX;
      pointerY = event.clientY;
      if (!pending) {
        pending = true;
        rafId = window.requestAnimationFrame(update);
      }
    };

    const handleLeave = () => {
      el.style.opacity = '0';
    };

    window.addEventListener('pointermove', handleMove, { passive: true });
    document.addEventListener('pointerleave', handleLeave);

    return () => {
      window.removeEventListener('pointermove', handleMove);
      document.removeEventListener('pointerleave', handleLeave);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [prefersReducedMotion]);

  if (prefersReducedMotion) return null;

  return (
    <div
      ref={auraRef}
      data-testid="wisp-cursor-glow"
      data-motion-tier="micro"
      aria-hidden="true"
      className="pointer-events-none fixed left-0 top-0 z-40 h-[140px] w-[140px] rounded-full opacity-0 transition-opacity duration-200"
      style={{
        background:
          'radial-gradient(circle, rgba(245, 200, 107, 0.52) 0%, rgba(245, 200, 107, 0.16) 44%, rgba(245, 200, 107, 0) 74%)',
      }}
    />
  );
}
