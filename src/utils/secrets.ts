import type { LumenCompletionState, StorageLike } from './games';

export const WISPS_STORAGE_KEY = 'driftlands_wisps_collected';
export const LUCID_MODE_STORAGE_KEY = 'driftlands_lucid_mode';
export const LUMEN_PER_WISP = 10;
export const LUMEN_PER_GAME = 15;
export const MAX_SCROLL_LUMEN = 20;
export const TOTAL_WISPS = 5;

export type WispId =
  | 'wisp-act-0'
  | 'wisp-act-1'
  | 'wisp-act-2'
  | 'wisp-act-3'
  | 'wisp-act-4';

export interface WispDefinition {
  id: WispId;
  order: number;
  locationLabel: string;
  whisper: string;
}

export const WISPS: WispDefinition[] = [
  {
    id: 'wisp-act-0',
    order: 1,
    locationLabel: 'Act 0',
    whisper: 'Deb is the public name; Dev is the builder alias.',
  },
  {
    id: 'wisp-act-1',
    order: 2,
    locationLabel: 'Act I',
    whisper: 'DGCA-certified drone pilot.',
  },
  {
    id: 'wisp-act-4',
    order: 3,
    locationLabel: 'Act IV',
    whisper: 'Triage discipline from healthcare and financial-services operations.',
  },
  {
    id: 'wisp-act-2',
    order: 4,
    locationLabel: 'Act II · Island 01',
    whisper: "I built a dependency-risk product because I've lived hidden dependency.",
  },
  {
    id: 'wisp-act-3',
    order: 5,
    locationLabel: 'Act III',
    whisper: 'The 220–250 cases-a-month reflex.',
  },
];

export const AURORA_VAULT_COPY_VERBATIM =
  'The Career Canonical Knowledge Base is the fact base: identity, chronology, skills, evidence. The Career Intelligence & Evidence Repository ties every claim to a source and preserves disagreements instead of hiding them. The Career Application Factory turns that evidence into resumes, cover letters, and interview prep. Evidence is infrastructure, not decoration: tailoring never creates a second truth, and concepts stay in the vault until they earn an island.';

export const KONAMI_SEQUENCE = [
  'ArrowUp',
  'ArrowUp',
  'ArrowDown',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'ArrowLeft',
  'ArrowRight',
  'b',
  'a',
] as const;

export function normalizeKonamiKey(key: string): string {
  if (key.length === 1) {
    return key.toLowerCase();
  }
  return key;
}

export function advanceKonamiProgress(currentIndex: number, rawKey: string): {
  nextIndex: number;
  triggered: boolean;
} {
  const key = normalizeKonamiKey(rawKey);
  const expected = KONAMI_SEQUENCE[currentIndex];
  if (key === expected) {
    const next = currentIndex + 1;
    if (next >= KONAMI_SEQUENCE.length) {
      return { nextIndex: 0, triggered: true };
    }
    return { nextIndex: next, triggered: false };
  }
  // Allow overlapping restarts (e.g., extra ArrowUp)
  if (key === KONAMI_SEQUENCE[0]) {
    return { nextIndex: currentIndex >= 2 ? 2 : 1, triggered: false };
  }
  return { nextIndex: 0, triggered: false };
}

export function readCollectedWisps(storage: StorageLike | null | undefined): WispId[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(WISPS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const validIds = new Set<string>(WISPS.map((w) => w.id));
    const unique: WispId[] = [];
    for (const item of parsed) {
      if (typeof item === 'string' && validIds.has(item) && !unique.includes(item as WispId)) {
        unique.push(item as WispId);
      }
    }
    return unique;
  } catch {
    return [];
  }
}

export function writeCollectedWisps(
  wisps: WispId[],
  storage: StorageLike | null | undefined
): void {
  if (!storage) return;
  try {
    storage.setItem(WISPS_STORAGE_KEY, JSON.stringify(wisps));
  } catch {
    // Ignore storage write restrictions
  }
}

export function collectWisp(
  current: readonly WispId[],
  wispId: WispId
): { nextWisps: WispId[]; added: boolean; count: number } {
  if (current.includes(wispId)) {
    return { nextWisps: [...current], added: false, count: current.length };
  }
  const nextWisps = [...current, wispId];
  return { nextWisps, added: true, count: nextWisps.length };
}

export function isVaultUnlocked(wisps: readonly WispId[]): boolean {
  return wisps.length >= TOTAL_WISPS;
}

/**
 * Combined Lumen meter [0..100]:
 * - Scroll progress: 0..20
 * - Five wisps: 0..50 (+10 each)
 * - Two Act III games: 0..30 (+15 each)
 */
export function computeCombinedLumen(input: {
  scrollProgress: number;
  wispsCount: number;
  games: LumenCompletionState;
}): number {
  const safeScroll = Number.isFinite(input.scrollProgress)
    ? Math.max(0, Math.min(1, input.scrollProgress))
    : 0;
  const scrollLumen = Math.round(safeScroll * MAX_SCROLL_LUMEN);
  const wispLumen = Math.min(TOTAL_WISPS, Math.max(0, input.wispsCount)) * LUMEN_PER_WISP;
  const gameLumen =
    (input.games.signalStormDone ? LUMEN_PER_GAME : 0) +
    (input.games.schemaGuardianDone ? LUMEN_PER_GAME : 0);

  return Math.max(0, Math.min(100, scrollLumen + wispLumen + gameLumen));
}

export function readLucidMode(storage: StorageLike | null | undefined): boolean {
  if (!storage) return false;
  try {
    return storage.getItem(LUCID_MODE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function writeLucidMode(
  enabled: boolean,
  storage: StorageLike | null | undefined
): void {
  if (!storage) return;
  try {
    storage.setItem(LUCID_MODE_STORAGE_KEY, enabled ? '1' : '0');
  } catch {
    // Ignore storage restrictions
  }
}
