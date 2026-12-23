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
