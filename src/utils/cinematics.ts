export type WeatherActId = 'descent' | 'operator' | 'builder' | 'systems' | 'lab' | 'credits';

export interface WeatherPalette {
  id: WeatherActId | 'lucid';
  label: string;
  top: string;
  mid: string;
  horizon: string;
  fog: string;
  sun: string;
  sunIntensity: number;
  fogDensity: number;
  auroraStrength: number;
  rayOpacity: number;
}

export const WEATHER_PALETTES: Record<WeatherActId | 'lucid', WeatherPalette> = {
  descent: {
    id: 'descent',
    label: 'Dawn',
    top: '#DDE9FF',
    mid: '#F6E2EF',
    horizon: '#FFE1C9',
    fog: '#DCE5F4',
    sun: '#FFF0DB',
    sunIntensity: 0.16,
    fogDensity: 0.0155,
    auroraStrength: 0.08,
    rayOpacity: 0.24,
  },
  operator: {
    id: 'operator',
    label: 'Morning Gold',
    top: '#E6F0FF',
    mid: '#F7E9DC',
    horizon: '#FFE3BA',
    fog: '#E5E7F0',
    sun: '#FFE6B5',
    sunIntensity: 0.24,
    fogDensity: 0.014,
    auroraStrength: 0.05,
    rayOpacity: 0.34,
  },
  builder: {
    id: 'builder',
    label: 'Noon',
    top: '#DCEEFF',
    mid: '#EEF5FC',
    horizon: '#FFF4E6',
    fog: '#DAE8F5',
    sun: '#FFFFFF',
    sunIntensity: 0.18,
    fogDensity: 0.0125,
    auroraStrength: 0.04,
    rayOpacity: 0.22,
  },
  systems: {
    id: 'systems',
    label: 'Rose Dusk',
    top: '#CBD3F2',
    mid: '#F0CBE2',
    horizon: '#FFC9B8',
    fog: '#E4D1E4',
    sun: '#FFBFA8',
    sunIntensity: 0.28,
    fogDensity: 0.0175,
    auroraStrength: 0.12,
    rayOpacity: 0.32,
  },
  lab: {
    id: 'lab',
    label: 'Soft Evening',
    top: '#BAC4E8',
    mid: '#DBD1EC',
    horizon: '#F4D5C8',
    fog: '#D2D4E8',
    sun: '#FFE2CF',
    sunIntensity: 0.15,
    fogDensity: 0.0145,
    auroraStrength: 0.16,
    rayOpacity: 0.16,
  },
  credits: {
    id: 'credits',
    label: 'Soft Evening',
    top: '#B5C0E6',
    mid: '#D7CCE8',
    horizon: '#F2D2C4',
    fog: '#CFD3E6',
    sun: '#FFDCC7',
    sunIntensity: 0.16,
    fogDensity: 0.0115,
    auroraStrength: 0.2,
    rayOpacity: 0.2,
  },
  lucid: {
    id: 'lucid',
    label: 'Indigo Aurora',
    top: '#141A33',
    mid: '#1C2548',
    horizon: '#252B56',
    fog: '#19203E',
    sun: '#7FD8BE',
    sunIntensity: 0.0,
    fogDensity: 0.0135,
    auroraStrength: 1.0,
    rayOpacity: 0.0,
  },
};

export function resolveWeatherPalette(
  activeAct: string,
  lucidMode: boolean,
  showingPreloader = false
): WeatherPalette {
  if (lucidMode) {
    return WEATHER_PALETTES.lucid;
  }
  if (showingPreloader) {
    return WEATHER_PALETTES.descent;
  }
  if (activeAct === 'operator') return WEATHER_PALETTES.operator;
  if (activeAct === 'builder') return WEATHER_PALETTES.builder;
  if (activeAct === 'systems') return WEATHER_PALETTES.systems;
  if (activeAct === 'lab') return WEATHER_PALETTES.lab;
  if (activeAct === 'credits') return WEATHER_PALETTES.credits;
  return WEATHER_PALETTES.descent;
}

/**
 * Exponential damping factor producing a ~1.5s crossfade (~95% settled at t = 1.5s).
 */
export function weatherCrossfadeAlpha(dtSeconds: number, crossfadeSeconds = 1.5): number {
  if (!Number.isFinite(dtSeconds) || dtSeconds <= 0) return 0;
  const duration = Math.max(0.1, crossfadeSeconds);
  return Math.min(1, 1 - Math.exp((-3.0 * dtSeconds) / duration));
}

export const DOLLY_ZOOM_DURATION_MS = 1200;
export const BASE_CAMERA_FOV = 42;
export const DOLLY_PEAK_FOV = 60;
export const DOLLY_MAX_Z_OFFSET = -3.6;

/**
 * Single Act II -> III dolly-zoom envelope over 1.2s.
 * Uses a smooth sin(pi * t) pulse so FOV expands 42 -> 60 -> 42 while dollying in.
 */
export function sampleDollyZoom(elapsedMs: number): {
  active: boolean;
  fov: number;
  zOffset: number;
} {
  if (!Number.isFinite(elapsedMs) || elapsedMs <= 0 || elapsedMs >= DOLLY_ZOOM_DURATION_MS) {
    return { active: false, fov: BASE_CAMERA_FOV, zOffset: 0 };
  }
  const u = elapsedMs / DOLLY_ZOOM_DURATION_MS;
  const pulse = Math.sin(u * Math.PI);
  return {
    active: true,
    fov: BASE_CAMERA_FOV + (DOLLY_PEAK_FOV - BASE_CAMERA_FOV) * pulse,
    zOffset: DOLLY_MAX_Z_OFFSET * pulse,
  };
}

/**
 * Rack-focus normalized distance in [0, 1] for DepthOfField focusDistance.
 */
export function computeFocusDistanceNorm(
  distanceToTarget: number,
  near = 0.2,
  far = 140
): number {
  if (!Number.isFinite(distanceToTarget) || far <= near) return 0.08;
  return Math.max(0.01, Math.min(0.95, (distanceToTarget - near) / (far - near)));
}

/**
 * Eased paper-plane unfold progress [0, 1] -> smooth island scale, wing fold, and pitch tilt.
 */
export function computeUnfoldPose(progress: number): {
  islandScale: number;
  islandPitchX: number;
  planeOpacity: number;
  planeScale: number;
} {
  const t = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));
  // Smooth easeOutBack-like gentle settle
  const ease = 1 - Math.pow(1 - t, 3);
  const overshoot = ease + Math.sin(t * Math.PI) * 0.06 * (1 - t);
  return {
    islandScale: Math.max(0.08, overshoot),
    islandPitchX: (1 - ease) * 0.42,
    planeOpacity: Math.max(0, 1 - Math.min(1, t * 2.1)),
    planeScale: 1 + t * 0.55,
  };
}

/**
 * Full-archipelago pullback payoff shot shown in Credits.
 */
export const CREDITS_PULLBACK_POSE = {
  position: [0.0, -2.2, 41.5] as [number, number, number],
  target: [0.0, -4.0, -2.2] as [number, number, number],
  fov: 48,
};

/**
 * Ascending pentatonic combo frequency for arcade catch pitch-up feedback.
 */
export function getComboCatchFrequency(streak: number): number {
  const scale = [392.0, 440.0, 493.88, 523.25, 587.33, 659.25, 783.99, 880.0, 987.77, 1046.5];
  const idx = Math.max(0, Math.min(scale.length - 1, Math.floor(streak) - 1));
  return scale[idx] ?? 392.0;
}

/**
 * Arcade game juice constants (shared across Signal Storm & Schema Guardian).
 */
export const GAME_JUICE = {
  hitStopMs: 50,
  shakePx: 4,
  shakeDurationMs: 120,
  catchParticleCount: 12,
  scorePopScale: 1.28,
} as const;

/**
 * 1. Cloud-corridor act boundaries (only trigger once on downward transition; never on scroll-up re-entry).
 */
export const ACT_ORDER = ['operator', 'builder', 'systems', 'lab', 'credits'] as const;
export type ActOrderId = (typeof ACT_ORDER)[number];

export interface ActBoundaryResult {
  triggered: boolean;
  boundaryId: string | null;
}

export function resolveActBoundaryTransition(
  prevAct: string,
  nextAct: string,
  crossedBoundaries: Set<string>
): ActBoundaryResult {
  const prevIdx = ACT_ORDER.indexOf(prevAct as ActOrderId);
  const nextIdx = ACT_ORDER.indexOf(nextAct as ActOrderId);
  if (prevIdx < 0 || nextIdx <= prevIdx) {
    return { triggered: false, boundaryId: null };
  }
  const entryFrom = ACT_ORDER[nextIdx - 1];
  const boundaryId = `${entryFrom}->${nextAct}`;
  if (crossedBoundaries.has(boundaryId)) {
    return { triggered: false, boundaryId: null };
  }
  crossedBoundaries.add(boundaryId);
  return { triggered: true, boundaryId };
}

/**
 * 2. Island Exploded View spring config (260 / 22) and per-island Space Mono layer labels.
 */
export const EXPLODED_SPRING = {
  stiffness: 260,
  damping: 22,
} as const;

export interface IslandInspectPart {
  label: string;
  offsetY: number;
  labelAnchor: [number, number, number];
}

export const ISLAND_INSPECT_LAYERS: readonly (readonly IslandInspectPart[])[] = [
  // 0: BusFactor.fyi
  [
    { label: 'repo snapshot', offsetY: -0.35, labelAnchor: [2.25, -0.35, 0.2] },
    { label: 'ownership graph', offsetY: 1.2, labelAnchor: [-1.6, 0.85, 0.45] },
    { label: 'risk read model', offsetY: 2.45, labelAnchor: [1.65, 1.45, -0.1] },
  ],
  // 1: AI Growth Engine
  [
    { label: 'signal intake', offsetY: -0.35, labelAnchor: [-2.15, -0.3, 0.2] },
    { label: 'proof surface', offsetY: 1.0, labelAnchor: [1.65, 0.5, 0.5] },
    { label: 'audit pipeline', offsetY: 2.1, labelAnchor: [-1.55, 1.65, 0.15] },
    { label: 'growth turbine', offsetY: 3.15, labelAnchor: [1.45, 2.35, 0.35] },
  ],
  // 2: ClientOS + CareerOS
  [
    { label: 'fact ledger', offsetY: -0.35, labelAnchor: [2.3, -0.3, 0.15] },
    { label: 'event log', offsetY: 1.25, labelAnchor: [-1.85, 0.9, 0.35] },
    { label: 'scoping bridge', offsetY: 2.5, labelAnchor: [0.15, 1.35, 0.4] },
  ],
  // 3: Physio Suite
  [
    { label: 'camera frame', offsetY: -0.35, labelAnchor: [-2.15, -0.3, 0.2] },
    { label: 'on-device pose', offsetY: 1.15, labelAnchor: [1.55, 0.75, 0.4] },
    { label: 'kinetic loop', offsetY: 2.35, labelAnchor: [-1.65, 0.95, 0.45] },
  ],
  // 4: CNC Microfactory
  [
    { label: 'wedge spec', offsetY: -0.35, labelAnchor: [2.25, -0.3, 0.15] },
    { label: 'cnc cell', offsetY: 1.2, labelAnchor: [-1.75, 0.85, 0.25] },
    { label: 'export gantry', offsetY: 2.45, labelAnchor: [1.65, 1.75, -0.15] },
  ],
  // 5: Venture Lab
  [
    { label: 'research corpus', offsetY: -0.35, labelAnchor: [-2.15, -0.3, 0.2] },
    { label: 'thesis lens', offsetY: 1.2, labelAnchor: [1.55, 1.05, 0.25] },
    { label: 'deal beacon', offsetY: 2.45, labelAnchor: [-1.45, 2.3, 0.15] },
  ],
] as const;

/**
 * 3. Velocity Lens post-processing formulas (Hardware GPU only).
 */
export function computeChromaticAberrationOffset(velocityAbs: number): number {
  if (!Number.isFinite(velocityAbs)) return 0;
  return Math.min(0.0015, Math.max(0, Math.abs(velocityAbs) * 0.00004));
}

export function computeAfterimageDamp(velocityAbs: number): number {
  if (!Number.isFinite(velocityAbs)) return 0;
  return Math.abs(velocityAbs) > 40 ? 0.55 : 0;
}

/**
 * 4. Lucid Gravity Flip: 0 -> pi Z rotation over 2.5s and upward dust flow; revert on exit.
 */
export const LUCID_GRAVITY_FLIP_SECONDS = 2.5;

export function advanceGravityFlip(
  currentProgress: number,
  lucidMode: boolean,
  dtSeconds: number,
  durationSeconds = LUCID_GRAVITY_FLIP_SECONDS
): { progress: number; rotationZ: number; dustBlend: number } {
  const safeCurrent = Math.max(0, Math.min(1, Number.isFinite(currentProgress) ? currentProgress : 0));
  const dt = Math.max(0, Number.isFinite(dtSeconds) ? dtSeconds : 0);
  const step = durationSeconds > 0 ? dt / durationSeconds : 1;
  const next = lucidMode
    ? Math.min(1, safeCurrent + step)
    : Math.max(0, safeCurrent - step);
  const smooth = next * next * (3 - 2 * next);
  return {
    progress: next,
    rotationZ: Math.PI * smooth,
    dustBlend: smooth,
  };
}

/**
 * 5. Credits Constellation Line2 dashoffset envelope over 1.8s.
 */
export const CONSTELLATION_DRAW_SECONDS = 1.8;

export function computeConstellationDashState(
  progress01: number,
  totalLength: number
): { dashSize: number; gapSize: number; dashOffset: number; opacity: number } {
  const t = Math.max(0, Math.min(1, Number.isFinite(progress01) ? progress01 : 0));
  const safeLen = Math.max(0.001, Number.isFinite(totalLength) ? totalLength : 1);
  const eased = t * t * (3 - 2 * t);
  const dashOffset = eased >= 0.999 ? 0 : safeLen * (1 - eased) + 0.02;
  return {
    dashSize: safeLen,
    gapSize: safeLen + 2,
    dashOffset,
    opacity: t <= 0.01 ? 0 : Math.min(0.95, 0.35 + eased * 0.6),
  };
}

/**
 * 6. Sound-reactive gold dust size modulation (+-20% around 1.0 when enabled).
 */
export function computeAudioDustScale(amplitude01: number, soundEnabled: boolean): number {
  if (!soundEnabled) return 1.0;
  const clamped = Math.max(0, Math.min(1, Number.isFinite(amplitude01) ? amplitude01 : 0));
  return 0.8 + clamped * 0.4;
}

/**
 * 7. Adaptive Quality rolling FPS state machine:
 *    <48fps for 3s -> drop DoF, then bloom, then dpr to 1.
 *    >56fps for 5s -> restore step-by-step.
 */
export type QualityTier = 'high' | 'no-dof' | 'no-bloom' | 'dpr-1';

export const QUALITY_TIER_ORDER: readonly QualityTier[] = [
  'high',
  'no-dof',
  'no-bloom',
  'dpr-1',
];

export const QUALITY_TIER_SETTINGS: Record<
  QualityTier,
  { dofEnabled: boolean; bloomEnabled: boolean; dprCap: number }
> = {
  high: { dofEnabled: true, bloomEnabled: true, dprCap: 1.75 },
  'no-dof': { dofEnabled: false, bloomEnabled: true, dprCap: 1.75 },
  'no-bloom': { dofEnabled: false, bloomEnabled: false, dprCap: 1.75 },
  'dpr-1': { dofEnabled: false, bloomEnabled: false, dprCap: 1.0 },
};

export interface AdaptiveQualityState {
  tier: QualityTier;
  rollingFps: number;
  lowFpsSeconds: number;
  highFpsSeconds: number;
}

export function createAdaptiveQualityState(): AdaptiveQualityState {
  return {
    tier: 'high',
    rollingFps: 60,
    lowFpsSeconds: 0,
    highFpsSeconds: 0,
  };
}

export function stepAdaptiveQuality(
  state: AdaptiveQualityState,
  fpsSample: number,
  dtSeconds: number
): AdaptiveQualityState {
  if (!Number.isFinite(fpsSample) || fpsSample <= 0 || !Number.isFinite(dtSeconds) || dtSeconds <= 0) {
    return state;
  }
  // Smooth rolling FPS (EMA ~0.6s window)
  const clampedSample = Math.max(5, Math.min(240, fpsSample));
  const blend = Math.min(1, dtSeconds * 3.5);
  const rollingFps = state.rollingFps + (clampedSample - state.rollingFps) * blend;

  const idx = QUALITY_TIER_ORDER.indexOf(state.tier);
  let lowFpsSeconds = state.lowFpsSeconds;
  let highFpsSeconds = state.highFpsSeconds;
  let tier = state.tier;

  if (rollingFps < 48) {
    highFpsSeconds = 0;
    lowFpsSeconds += dtSeconds;
    if (lowFpsSeconds >= 3.0 && idx < QUALITY_TIER_ORDER.length - 1) {
      tier = QUALITY_TIER_ORDER[idx + 1];
      lowFpsSeconds = 0;
    }
  } else if (rollingFps > 56) {
    lowFpsSeconds = 0;
    highFpsSeconds += dtSeconds;
    if (highFpsSeconds >= 5.0 && idx > 0) {
      tier = QUALITY_TIER_ORDER[idx - 1];
      highFpsSeconds = 0;
    }
  } else {
    lowFpsSeconds = 0;
    highFpsSeconds = 0;
  }

  return {
    tier,
    rollingFps,
    lowFpsSeconds,
    highFpsSeconds,
  };
}

