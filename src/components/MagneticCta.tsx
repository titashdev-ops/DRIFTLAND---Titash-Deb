import { useEffect, useRef, type ReactNode } from 'react';
import {
  MOTION_TIERS,
  computeMagneticOffset,
  isSpringSettled,
  stepSpring,
} from '../utils/motionSystem';
import { usePrefersReducedMotion } from '../utils/usePrefersReducedMotion';

interface MagneticCtaProps {
  children: ReactNode;
  className?: string;
}

/**
 * MICRO tier magnetic wrapper (80px attraction radius, max 8px travel, spring 300/20).
 * Transform-only; disabled automatically under coarse pointer or reduced motion.
 */
export function MagneticCta({ children, className = '' }: MagneticCtaProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion) return;
    if (window.matchMedia('(pointer: coarse)').matches) return;

    const sx = { value: 0, velocity: 0 };
    const sy = { value: 0, velocity: 0 };
    let targetX = 0;
    let targetY = 0;
    let rafId = 0;
    let lastTs = 0;

    const tick = (ts: number) => {
      const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 1 / 60;
      lastTs = ts;
      const nx = stepSpring(sx, targetX, MOTION_TIERS.micro.spring.stiffness, MOTION_TIERS.micro.spring.damping, dt);
      const ny = stepSpring(sy, targetY, MOTION_TIERS.micro.spring.stiffness, MOTION_TIERS.micro.spring.damping, dt);
      sx.value = nx.value;
      sx.velocity = nx.velocity;
      sy.value = ny.value;
      sy.velocity = ny.velocity;

      el.style.transform = `translate3d(${sx.value.toFixed(2)}px, ${sy.value.toFixed(2)}px, 0)`;

      if (isSpringSettled(sx, targetX, 0.01) && isSpringSettled(sy, targetY, 0.01)) {
        sx.value = targetX;
        sx.velocity = 0;
        sy.value = targetY;
        sy.velocity = 0;
        el.style.transform = targetX === 0 && targetY === 0 ? '' : `translate3d(${targetX.toFixed(2)}px, ${targetY.toFixed(2)}px, 0)`;
        rafId = 0;
        lastTs = 0;
        return;
      }
      rafId = window.requestAnimationFrame(tick);
    };

    const kick = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const handleMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      const dx = event.clientX - cx;
      const dy = event.clientY - cy;
      // Compute edge-aware attraction radius of 80px around the CTA center/bounds
      const padX = Math.max(0, Math.abs(dx) - rect.width * 0.5);
      const padY = Math.max(0, Math.abs(dy) - rect.height * 0.5);
      const edgeDist = Math.hypot(padX, padY);
      if (edgeDist > MOTION_TIERS.micro.magneticRadiusPx) {
        if (targetX !== 0 || targetY !== 0) {
          targetX = 0;
          targetY = 0;
          kick();
        }
        return;
      }
      const res = computeMagneticOffset(
        dx,
        dy,
        MOTION_TIERS.micro.magneticRadiusPx + Math.max(rect.width, rect.height) * 0.5,
        MOTION_TIERS.micro.magneticMaxTravelPx
      );
      targetX = res.x;
      targetY = res.y;
      kick();
    };

    const handleLeave = () => {
      targetX = 0;
      targetY = 0;
      kick();
    };

    window.addEventListener('pointermove', handleMove, { passive: true });
    window.addEventListener('pointerleave', handleLeave);

    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerleave', handleLeave);
      if (rafId) window.cancelAnimationFrame(rafId);
      el.style.transform = '';
    };
  }, [prefersReducedMotion]);

  return (
    <div
      ref={ref}
      data-motion-tier="micro"
      data-magnetic="true"
      className={`inline-flex ${className}`}
    >
      {children}
    </div>
  );
}
