import { useEffect, useRef, type ReactNode } from 'react';
import {
  MOTION_TIERS,
  computeCardTilt,
  isSpringSettled,
  stepSpring,
} from '../utils/motionSystem';
import { usePrefersReducedMotion } from '../utils/usePrefersReducedMotion';

interface TiltCardProps {
  children: ReactNode;
  className?: string;
  onHoverChange?: (hovering: boolean) => void;
}

/**
 * MICRO tier card wrapper: leans <= 2deg toward the cursor on hover with spring 300/20 settle.
 * Fires onHoverChange so matching 3D island dioramas can speed up their idle animation.
 */
export function TiltCard({ children, className = '', onHoverChange }: TiltCardProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const ref = useRef<HTMLDivElement | null>(null);
  const onHoverRef = useRef(onHoverChange);
  onHoverRef.current = onHoverChange;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const isCoarse = window.matchMedia('(pointer: coarse)').matches;
    if (prefersReducedMotion || isCoarse) {
      return;
    }

    const rx = { value: 0, velocity: 0 };
    const ry = { value: 0, velocity: 0 };
    let targetX = 0;
    let targetY = 0;
    let rafId = 0;
    let lastTs = 0;

    const tick = (ts: number) => {
      const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 1 / 60;
      lastTs = ts;
      const nrx = stepSpring(rx, targetX, MOTION_TIERS.micro.spring.stiffness, MOTION_TIERS.micro.spring.damping, dt);
      const nry = stepSpring(ry, targetY, MOTION_TIERS.micro.spring.stiffness, MOTION_TIERS.micro.spring.damping, dt);
      rx.value = nrx.value;
      rx.velocity = nrx.velocity;
      ry.value = nry.value;
      ry.velocity = nry.velocity;

      el.style.transform = `perspective(960px) rotateX(${rx.value.toFixed(2)}deg) rotateY(${ry.value.toFixed(2)}deg)`;

      if (isSpringSettled(rx, targetX, 0.01) && isSpringSettled(ry, targetY, 0.01)) {
        rx.value = targetX;
        rx.velocity = 0;
        ry.value = targetY;
        ry.velocity = 0;
        el.style.transform =
          targetX === 0 && targetY === 0
            ? ''
            : `perspective(960px) rotateX(${targetX.toFixed(2)}deg) rotateY(${targetY.toFixed(2)}deg)`;
        rafId = 0;
        lastTs = 0;
        return;
      }
      rafId = window.requestAnimationFrame(tick);
    };

    const kick = () => {
      if (!rafId) rafId = window.requestAnimationFrame(tick);
    };

    const handleEnter = () => {
      onHoverRef.current?.(true);
    };

    const handleMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((event.clientY - rect.top) / rect.height) * 2 - 1;
      const tilt = computeCardTilt(nx, ny, MOTION_TIERS.micro.cardMaxTiltDeg);
      targetX = tilt.rotateX;
      targetY = tilt.rotateY;
      kick();
    };

    const handleLeave = () => {
      targetX = 0;
      targetY = 0;
      onHoverRef.current?.(false);
      kick();
    };

    el.addEventListener('pointerenter', handleEnter);
    el.addEventListener('pointermove', handleMove, { passive: true });
    el.addEventListener('pointerleave', handleLeave);

    return () => {
      el.removeEventListener('pointerenter', handleEnter);
      el.removeEventListener('pointermove', handleMove);
      el.removeEventListener('pointerleave', handleLeave);
      if (rafId) window.cancelAnimationFrame(rafId);
      el.style.transform = '';
      onHoverRef.current?.(false);
    };
  }, [prefersReducedMotion]);

  return (
    <div ref={ref} data-motion-tier="micro" data-tilt-card="true" className={className}>
      {children}
    </div>
  );
}
