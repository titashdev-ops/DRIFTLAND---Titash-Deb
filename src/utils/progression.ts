import { CHAPTERS, type ChapterId } from '../data/world';
import type { ArcadeGameId, GameCompletionMeta, StorageLike } from './gameMeta';
import { TOTAL_WISPS, WISPS, type WispId } from './secrets';

export const ACHIEVEMENTS_STORAGE_KEY = 'driftlands_achievements';
export const FLIGHT_LOG_STORAGE_KEY = 'driftlands_flight_log';
export const KONAMI_HINT_STORAGE_KEY = 'driftlands_konami_hint_shown';

export const KONAMI_HINT_TOAST_MESSAGE = 'The old code still works here.';

export type AchievementId =
  | 'first-light'
  | 'storm-chaser'
  | 'perfect-route'
  | 'gatekeeper'
  | 'lucid-dreamer'
  | 'archivist';

export interface AchievementDefinition {
  id: AchievementId;
  title: string;
  criteria: string;
}

export const ACHIEVEMENTS: AchievementDefinition[] = [
  {
    id: 'first-light',
    title: 'First Light',
    criteria: 'First wisp collected',
  },
  {
    id: 'storm-chaser',
    title: 'Storm Chaser',
    criteria: 'Signal Storm score 150 or more',
  },
  {
    id: 'perfect-route',
    title: 'Perfect Route',
    criteria: 'Signal Storm finished with zero misses',
  },
  {
    id: 'gatekeeper',
    title: 'Gatekeeper',
    criteria: 'Schema Guardian score 120 or more',
  },
  {
    id: 'lucid-dreamer',
    title: 'Lucid Dreamer',
    criteria: 'Konami code entered',
  },
  {
    id: 'archivist',
    title: 'Archivist',
    criteria: 'Aurora Vault opened (5/5 wisps)',
  },
];

const VALID_ACHIEVEMENT_IDS = new Set<string>(ACHIEVEMENTS.map((a) => a.id));
const VALID_CHAPTER_IDS = new Set<string>(CHAPTERS.map((c) => c.id));
const CHAPTER_ORDER: readonly ChapterId[] = CHAPTERS.map((c) => c.id);

export const WISP_CHAPTER_MAP: Record<WispId, ChapterId> = {
  'wisp-act-0': 'operator',
  'wisp-act-1': 'operator',
  'wisp-act-2': 'builder',
  'wisp-act-3': 'systems',
  'wisp-act-4': 'lab',
};

export function readEarnedAchievements(
  storage: StorageLike | null | undefined
): AchievementId[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(ACHIEVEMENTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const unique: AchievementId[] = [];
    for (const item of parsed) {
      if (
        typeof item === 'string' &&
        VALID_ACHIEVEMENT_IDS.has(item) &&
        !unique.includes(item as AchievementId)
      ) {
        unique.push(item as AchievementId);
      }
    }
    return unique;
  } catch {
    return [];
  }
}

export function writeEarnedAchievements(
  ids: readonly AchievementId[],
  storage: StorageLike | null | undefined
): void {
  if (!storage) return;
  try {
    storage.setItem(ACHIEVEMENTS_STORAGE_KEY, JSON.stringify([...ids]));
  } catch {
    // Ignore storage quota or private mode restrictions
  }
}

export function awardAchievements(
  current: readonly AchievementId[],
  candidates: readonly AchievementId[]
): {
  nextEarned: AchievementId[];
  newlyEarned: AchievementDefinition[];
} {
  const nextEarned: AchievementId[] = [];
  for (const id of current) {
    if (VALID_ACHIEVEMENT_IDS.has(id) && !nextEarned.includes(id)) {
      nextEarned.push(id);
    }
  }

  const newlyEarned: AchievementDefinition[] = [];
  for (const candidate of candidates) {
    if (!VALID_ACHIEVEMENT_IDS.has(candidate)) continue;
    if (!nextEarned.includes(candidate)) {
      nextEarned.push(candidate);
      const def = ACHIEVEMENTS.find((a) => a.id === candidate);
      if (def) {
        newlyEarned.push(def);
      }
    }
  }

  return { nextEarned, newlyEarned };
}

export function getAchievementIdsForWispCount(wispsCount: number): AchievementId[] {
  const earned: AchievementId[] = [];
  if (wispsCount >= 1) earned.push('first-light');
  if (wispsCount >= TOTAL_WISPS) earned.push('archivist');
  return earned;
}

export function getAchievementIdsForGameResult(
  gameId: ArcadeGameId,
  score: number,
  meta?: Partial<GameCompletionMeta>
): AchievementId[] {
  const earned: AchievementId[] = [];
  if (gameId === 'signal-storm') {
    if (score >= 150) {
      earned.push('storm-chaser');
    }
    const misses = typeof meta?.misses === 'number' ? meta.misses : Number.POSITIVE_INFINITY;
    const completed = Boolean(meta?.completed);
    const handledCount =
      typeof meta?.handledCount === 'number' ? meta.handledCount : score > 0 ? 1 : 0;
    if (completed && misses === 0 && handledCount > 0) {
      earned.push('perfect-route');
    }
  } else if (gameId === 'schema-guardian') {
    if (score >= 120) {
      earned.push('gatekeeper');
    }
  }
  return earned;
}

export type WispCompassDirection = 'up' | 'down' | 'here';

export interface WispCompassTarget {
  wispId: WispId;
  targetChapterId: ChapterId;
  targetActLabel: string;
  direction: WispCompassDirection;
  uncollectedCount: number;
}

export function resolveNearestUncollectedWispTarget(
  activeChapterId: ChapterId,
  collectedWisps: readonly WispId[]
): WispCompassTarget | null {
  const collectedSet = new Set<WispId>(collectedWisps);
  const uncollected = WISPS.filter((w) => !collectedSet.has(w.id));
  if (uncollected.length === 0) {
    return null;
  }

  const currentIdx = CHAPTER_ORDER.indexOf(activeChapterId);
  const safeCurrentIdx = currentIdx === -1 ? 0 : currentIdx;

  let bestWisp = uncollected[0];
  let bestChapterIdx = CHAPTER_ORDER.indexOf(WISP_CHAPTER_MAP[bestWisp.id]);
  let bestDistance = Math.abs(bestChapterIdx - safeCurrentIdx);

  for (const wisp of uncollected.slice(1)) {
    const chId = WISP_CHAPTER_MAP[wisp.id];
    const chIdx = CHAPTER_ORDER.indexOf(chId);
    const dist = Math.abs(chIdx - safeCurrentIdx);
    const isForwardTie = dist === bestDistance && chIdx > safeCurrentIdx && bestChapterIdx < safeCurrentIdx;
    if (dist < bestDistance || isForwardTie) {
      bestWisp = wisp;
      bestChapterIdx = chIdx;
      bestDistance = dist;
    }
  }

  const targetChapterId = WISP_CHAPTER_MAP[bestWisp.id];
  const chapterMeta = CHAPTERS.find((c) => c.id === targetChapterId);
  const direction: WispCompassDirection =
    bestChapterIdx === safeCurrentIdx ? 'here' : bestChapterIdx < safeCurrentIdx ? 'up' : 'down';

  return {
    wispId: bestWisp.id,
    targetChapterId,
    targetActLabel: chapterMeta?.actLabel ?? bestWisp.locationLabel,
    direction,
    uncollectedCount: uncollected.length,
  };
}

export function readKonamiHintShown(storage: StorageLike | null | undefined): boolean {
  if (!storage) return false;
  try {
    return storage.getItem(KONAMI_HINT_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function writeKonamiHintShown(
  shown: boolean,
  storage: StorageLike | null | undefined
): void {
  if (!storage) return;
  try {
    storage.setItem(KONAMI_HINT_STORAGE_KEY, shown ? '1' : '0');
  } catch {
    // Ignore storage write restrictions
  }
}

export function shouldTriggerKonamiHint(wispsCount: number, alreadyShown: boolean): boolean {
  return !alreadyShown && wispsCount >= 3;
}

export interface FlightLogState {
  visitedActs: ChapterId[];
  lucidDiscovered: boolean;
}

export function readFlightLog(storage: StorageLike | null | undefined): FlightLogState {
  const empty: FlightLogState = { visitedActs: [], lucidDiscovered: false };
  if (!storage) return empty;
  try {
    const raw = storage.getItem(FLIGHT_LOG_STORAGE_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Partial<FlightLogState>;
    const rawActs = Array.isArray(parsed.visitedActs) ? parsed.visitedActs : [];
    const visitedActs: ChapterId[] = [];
    for (const act of rawActs) {
      if (
        typeof act === 'string' &&
        VALID_CHAPTER_IDS.has(act) &&
        !visitedActs.includes(act as ChapterId)
      ) {
        visitedActs.push(act as ChapterId);
      }
    }
    return {
      visitedActs,
      lucidDiscovered: Boolean(parsed.lucidDiscovered),
    };
  } catch {
    return empty;
  }
}

export function writeFlightLog(
  state: FlightLogState,
  storage: StorageLike | null | undefined
): void {
  if (!storage) return;
  try {
    storage.setItem(FLIGHT_LOG_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage write restrictions
  }
}

export function recordVisitedAct(
  state: FlightLogState,
  chapterId: ChapterId
): { nextState: FlightLogState; changed: boolean } {
  if (!VALID_CHAPTER_IDS.has(chapterId) || state.visitedActs.includes(chapterId)) {
    return { nextState: state, changed: false };
  }
  return {
    nextState: {
      ...state,
      visitedActs: [...state.visitedActs, chapterId],
    },
    changed: true,
  };
}

export function recordLucidDiscovered(state: FlightLogState): {
  nextState: FlightLogState;
  changed: boolean;
} {
  if (state.lucidDiscovered) {
    return { nextState: state, changed: false };
  }
  return {
    nextState: {
      ...state,
      lucidDiscovered: true,
    },
    changed: true,
  };
}
