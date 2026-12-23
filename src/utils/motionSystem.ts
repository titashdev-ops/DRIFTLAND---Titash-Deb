export type MotionTier = 'scenic' | 'narrative' | 'micro';

export const MOTION_TIERS = {
  scenic: {
    durationMs: 1600,
    minMs: 1200,
    maxMs: 2000,
    ease: 'cubic-bezier(0.22, 1, 0.36, 1)',
  },
  narrative: {
    durationMs: 780,
    minMs: 700,
    maxMs: 900,
    ease: 'cubic-bezier(0.16, 1, 0.3, 1)',
    lineStaggerMs: 40,
    supportingDelayMinMs: 80,
    supportingDelayMaxMs: 160,
    headingWeightFrom: 500,
    headingWeightTo: 750,
  },
  micro: {
    durationMs: 200,
    minMs: 150,
    maxMs: 250,
    spring: {
      stiffness: 300,
      damping: 20,
    },
    magneticRadiusPx: 80,
    magneticMaxTravelPx: 8,
    cardMaxTiltDeg: 2,
    pressScale: 0.97,
    underlineDrawMs: 200,
  },
} as const;

export const LENIS_LERP = 0.09;
export const MAX_GALLERY_SKEW_DEG = 2;

export interface SpringState {
  value: number;
  velocity: number;
}

/**
 * Semi-implicit Euler step for a unit-mass damped harmonic oscillator.
 * Clamps dt to <= 0.05s to prevent energy explosions when tabs resume.
 */
export function stepSpring(
  state: SpringState,
  target: number,
  stiffness: number = MOTION_TIERS.micro.spring.stiffness,
  damping: number = MOTION_TIERS.micro.spring.damping,
  rawDt: number = 1 / 60
): SpringState {
  const dt = Math.min(0.05, Math.max(0.001, Number.isFinite(rawDt) ? rawDt : 1 / 60));
  const displacement = state.value - target;
  const force = -stiffness * displacement - damping * state.velocity;
  const velocity = state.velocity + force * dt;
  const value = state.value + velocity * dt;
  return { value, velocity };
}

export function isSpringSettled(
  state: SpringState,
  target: number,
  epsilon = 0.004
): boolean {
  return Math.abs(state.value - target) < epsilon && Math.abs(state.velocity) < epsilon;
}

/**
 * Maps scroll velocity (px/s or Lenis velocity) to horizontal gallery skewY
 * strictly clamped within [-2deg, +2deg].
 */
export function clampGallerySkew(velocity: number, sensitivity = 0.045): number {
  if (!Number.isFinite(velocity)) return 0;
  const raw = velocity * sensitivity;
  return Math.max(-MAX_GALLERY_SKEW_DEG, Math.min(MAX_GALLERY_SKEW_DEG, raw));
}

/**
 * Subtle vertical stretch applied to 3D clouds during fast scrolling.
 * Returns multiplier in [1.0, 1.24].
 */
export function computeCloudStretch(velocityAbs: number): number {
  if (!Number.isFinite(velocityAbs) || velocityAbs <= 0) return 1;
  return 1 + Math.min(0.24, velocityAbs * 0.0085);
}

/**
 * Subtle fog density shift responding to scroll speed.
 */
export function computeFogDensity(baseDensity: number, velocityAbs: number): number {
  if (!Number.isFinite(velocityAbs) || velocityAbs <= 0) return baseDensity;
  const boost = Math.min(0.0075, velocityAbs * 0.00028);
  return baseDensity + boost;
}

/**
 * Magnetic attraction offset for primary CTAs.
 * Zero outside `radius`; smoothly pulls toward cursor capped at `maxTravel` px.
 */
export function computeMagneticOffset(
  dx: number,
  dy: number,
  radius: number = MOTION_TIERS.micro.magneticRadiusPx,
  maxTravel: number = MOTION_TIERS.micro.magneticMaxTravelPx
): { x: number; y: number; active: boolean } {
  if (!Number.isFinite(dx) || !Number.isFinite(dy) || radius <= 0) {
    return { x: 0, y: 0, active: false };
  }
  const dist = Math.hypot(dx, dy);
  if (dist >= radius || dist === 0) {
    return { x: 0, y: 0, active: false };
  }
  const strength = 1 - dist / radius;
  const mag = Math.min(maxTravel, maxTravel * strength * 1.15);
  return {
    x: (dx / dist) * mag,
    y: (dy / dist) * mag,
    active: true,
  };
}

/**
 * Subtle card hover tilt clamped to [-maxDeg, +maxDeg] from normalized pointer coords [-1, 1].
 */
export function computeCardTilt(
  normX: number,
  normY: number,
  maxDeg: number = MOTION_TIERS.micro.cardMaxTiltDeg
): { rotateX: number; rotateY: number } {
  const cx = Math.max(-1, Math.min(1, Number.isFinite(normX) ? normX : 0));
  const cy = Math.max(-1, Math.min(1, Number.isFinite(normY) ? normY : 0));
  return {
    rotateX: -cy * maxDeg,
    rotateY: cx * maxDeg,
  };
}

/**
 * Normalized [0, 1] golden glow intensity near an uncollected wisp.
 */
export function computeWispGlowProximity(distPx: number, radiusPx = 170): number {
  if (!Number.isFinite(distPx) || distPx >= radiusPx) return 0;
  const t = 1 - Math.max(0, distPx) / radiusPx;
  return t * t;
}

/**
 * Splits a plain string into clean line groups (preserving single line when no break/split needed,
 * or grouping into balanced 2-3 word display lines when requested for long headings).
 */
export function splitTextIntoLines(text: string, maxWordsPerLine = 3): string[] {
  const cleaned = text.trim();
  if (!cleaned) return [];
  if (cleaned.includes('\n')) {
    return cleaned.split('\n').map((l) => l.trim()).filter(Boolean);
  }
  const words = cleaned.split(/\s+/);
  if (words.length <= maxWordsPerLine) {
    return [cleaned];
  }
  const lines: string[] = [];
  for (let i = 0; i < words.length; i += maxWordsPerLine) {
    lines.push(words.slice(i, i + maxWordsPerLine).join(' '));
  }
  return lines;
}
