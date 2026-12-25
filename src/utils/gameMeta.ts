export const GAME_DURATION_SECONDS = 30;
export const LUMEN_BONUS_PER_GAME = 15;
export const MAX_SCHEMA_MISSES = 3;

export const SIGNAL_STORM_BEST_KEY = 'driftlands_signal_storm_best';
export const SCHEMA_GUARDIAN_BEST_KEY = 'driftlands_schema_guardian_best';
export const LUMEN_STATE_KEY = 'driftlands_lumen_state';

export const GAME_FUN_CAPTION = 'Scores are for fun, not benchmarks.';
export const SIGNAL_STORM_END_COPY = '220–250 real cases a month. This is that reflex.';
export const SCHEMA_GUARDIAN_END_COPY = 'One claim, one source, one confidence.';

export type ArcadeGameId = 'signal-storm' | 'schema-guardian';

export interface GameCompletionMeta {
  misses: number;
  completed: boolean;
  handledCount: number;
}

export interface LumenCompletionState {
  signalStormDone: boolean;
  schemaGuardianDone: boolean;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function computeComboMultiplier(streak: number): number {
  const safe = Number.isFinite(streak) ? Math.max(0, Math.floor(streak)) : 0;
  if (safe <= 1) return 1;
  return Number((1 + Math.min(5, safe - 1) * 0.2).toFixed(1));
}

export function formatComboMultiplier(streak: number): string {
  return `${computeComboMultiplier(streak).toFixed(1)}×`;
}

export function isPerfectGameRun(meta: GameCompletionMeta): boolean {
  return meta.completed && meta.misses === 0 && meta.handledCount > 0;
}

export function readBestScore(key: string, storage: StorageLike | null | undefined): number {
  if (!storage) return 0;
  try {
    const raw = storage.getItem(key);
    const parsed = Number.parseInt(raw ?? '', 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

export function saveBestScore(
  key: string,
  score: number,
  storage: StorageLike | null | undefined
): number {
  const cleanScore = Math.max(0, Math.round(Number.isFinite(score) ? score : 0));
  const current = readBestScore(key, storage);
  const next = Math.max(current, cleanScore);
  if (storage && next > current) {
    try {
      storage.setItem(key, String(next));
    } catch {
      // Ignore storage quota or private mode restrictions
    }
  }
  return next;
}

export function readLumenState(storage: StorageLike | null | undefined): LumenCompletionState {
  const empty: LumenCompletionState = { signalStormDone: false, schemaGuardianDone: false };
  if (!storage) return empty;
  try {
    const raw = storage.getItem(LUMEN_STATE_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Partial<LumenCompletionState>;
    return {
      signalStormDone: Boolean(parsed.signalStormDone),
      schemaGuardianDone: Boolean(parsed.schemaGuardianDone),
    };
  } catch {
    return empty;
  }
}

export function writeLumenState(
  state: LumenCompletionState,
  storage: StorageLike | null | undefined
): void {
  if (!storage) return;
  try {
    storage.setItem(LUMEN_STATE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage write failures
  }
}

export function markGameCompleted(
  state: LumenCompletionState,
  gameId: ArcadeGameId
): { nextState: LumenCompletionState; bonusAwarded: number } {
  if (gameId === 'signal-storm') {
    if (state.signalStormDone) {
      return { nextState: state, bonusAwarded: 0 };
    }
    return {
      nextState: { ...state, signalStormDone: true },
      bonusAwarded: LUMEN_BONUS_PER_GAME,
    };
  }
  if (state.schemaGuardianDone) {
    return { nextState: state, bonusAwarded: 0 };
  }
  return {
    nextState: { ...state, schemaGuardianDone: true },
    bonusAwarded: LUMEN_BONUS_PER_GAME,
  };
}

export function computeLumenTotal(state: LumenCompletionState): number {
  let total = 0;
  if (state.signalStormDone) total += LUMEN_BONUS_PER_GAME;
  if (state.schemaGuardianDone) total += LUMEN_BONUS_PER_GAME;
  return Math.min(100, total);
}
