import { GAME_DURATION_SECONDS } from './gameMeta';

export {
  GAME_DURATION_SECONDS,
  LUMEN_BONUS_PER_GAME,
  MAX_SCHEMA_MISSES,
  SIGNAL_STORM_BEST_KEY,
  SCHEMA_GUARDIAN_BEST_KEY,
  LUMEN_STATE_KEY,
  GAME_FUN_CAPTION,
  SIGNAL_STORM_END_COPY,
  SCHEMA_GUARDIAN_END_COPY,
  readBestScore,
  saveBestScore,
  readLumenState,
  writeLumenState,
  markGameCompleted,
  computeLumenTotal,
  computeComboMultiplier,
  formatComboMultiplier,
  isPerfectGameRun,
  type ArcadeGameId,
  type GameCompletionMeta,
  type LumenCompletionState,
  type StorageLike,
} from './gameMeta';

/* ============================================================================
 * 1. SIGNAL STORM: Pure Game Logic
 * ============================================================================ */

export type IssueType = 'licensing' | 'access' | 'configuration' | 'application' | 'account';
export type GateAction = 'SOLVE' | 'NORMALIZE' | 'ESCALATE';

export const ISSUE_TYPES: IssueType[] = [
  'licensing',
  'access',
  'configuration',
  'application',
  'account',
];

export const CROSS_SYSTEM_NAMES = ['ServiceNow', 'Salesforce', 'SAP'] as const;

export interface SignalIncidentCard {
  id: number;
  issueType: IssueType;
  headline: string;
  hasKnownSop: boolean;
  crossesSystems: boolean;
  systemPair: string | null;
  highImpact: boolean;
  slaRisk: boolean;
  correctGate: GateAction;
  flags: string[];
}

export interface SignalEvaluation {
  isCorrect: boolean;
  correctGate: GateAction;
  pointsAwarded: number;
  kbBonusAwarded: number;
  nextStreak: number;
  nextSolvedTypes: Set<IssueType>;
}

const SIGNAL_HEADLINES: Record<IssueType, string[]> = {
  licensing: ['Seat expired', 'Floating license cap', 'Renewal mismatch'],
  access: ['SSO token loop', 'Vault permission', 'Admin role lock'],
  configuration: ['Webhook schema drift', 'Region routing flag', 'API policy rule'],
  application: ['Export crash loop', 'Renderer freeze', 'Sync queue stall'],
  account: ['Tenant ownership', 'Billing entity move', 'Contract seat split'],
};

/**
 * Deterministic rule resolution:
 * 1. High impact or SLA risk -> ESCALATE
 * 2. Crosses ServiceNow / Salesforce / SAP -> NORMALIZE first
 * 3. Known SOP -> SOLVE
 */
export function resolveSignalGate(flags: {
  highImpact: boolean;
  slaRisk: boolean;
  crossesSystems: boolean;
}): GateAction {
  if (flags.highImpact || flags.slaRisk) {
    return 'ESCALATE';
  }
  if (flags.crossesSystems) {
    return 'NORMALIZE';
  }
  return 'SOLVE';
}

export function generateSignalCard(
  id: number,
  rng: () => number = Math.random,
  avoidHeadlines?: ReadonlySet<string>
): SignalIncidentCard {
  const issueType = ISSUE_TYPES[Math.floor(rng() * ISSUE_TYPES.length)] ?? 'licensing';
  const headlinePool = SIGNAL_HEADLINES[issueType];
  const filtered = avoidHeadlines
    ? headlinePool.filter((h) => !avoidHeadlines.has(h))
    : headlinePool;
  const pickPool = filtered.length > 0 ? filtered : headlinePool;
  const headline = pickPool[Math.floor(rng() * pickPool.length)] ?? headlinePool[0];

  const roll = rng();
  let highImpact = false;
  let slaRisk = false;
  let crossesSystems = false;
  let hasKnownSop = false;
  let systemPair: string | null = null;
  const flags: string[] = [];

  if (roll < 0.36) {
    // Clean SOLVE case (known SOP)
    hasKnownSop = true;
    flags.push('Known SOP');
  } else if (roll < 0.68) {
    // NORMALIZE case (crosses ServiceNow / Salesforce / SAP)
    crossesSystems = true;
    const i1 = Math.floor(rng() * CROSS_SYSTEM_NAMES.length);
    const i2 = (i1 + 1 + Math.floor(rng() * (CROSS_SYSTEM_NAMES.length - 1))) % CROSS_SYSTEM_NAMES.length;
    systemPair = `${CROSS_SYSTEM_NAMES[i1]} ↔ ${CROSS_SYSTEM_NAMES[i2]}`;
    flags.push(systemPair);
    if (rng() < 0.35) {
      hasKnownSop = true;
      flags.push('Known SOP');
    }
  } else {
    // ESCALATE case (high impact or SLA risk: takes precedence even over cross-system/SOP)
    if (rng() < 0.5) {
      highImpact = true;
      flags.push('High impact');
    } else {
      slaRisk = true;
      flags.push('SLA risk');
    }
    if (rng() < 0.3) {
      const sys = CROSS_SYSTEM_NAMES[Math.floor(rng() * CROSS_SYSTEM_NAMES.length)];
      crossesSystems = true;
      systemPair = sys;
      flags.push(sys);
    }
  }

  const correctGate = resolveSignalGate({ highImpact, slaRisk, crossesSystems });

  return {
    id,
    issueType,
    headline,
    hasKnownSop,
    crossesSystems,
    systemPair,
    highImpact,
    slaRisk,
    correctGate,
    flags,
  };
}

export function evaluateSignalMove(
  card: SignalIncidentCard,
  chosenGate: GateAction,
  currentStreak: number,
  solvedTypes: ReadonlySet<IssueType>
): SignalEvaluation {
  const isCorrect = chosenGate === card.correctGate;
  const nextSolvedTypes = new Set(solvedTypes);

  if (!isCorrect) {
    return {
      isCorrect: false,
      correctGate: card.correctGate,
      pointsAwarded: 0,
      kbBonusAwarded: 0,
      nextStreak: 0,
      nextSolvedTypes,
    };
  }

  const nextStreak = currentStreak + 1;
  const comboBonus = Math.min(nextStreak - 1, 5) * 2;
  const isRepeatSolve = chosenGate === 'SOLVE' && solvedTypes.has(card.issueType);
  const kbBonusAwarded = isRepeatSolve ? 8 : 0;

  if (chosenGate === 'SOLVE') {
    nextSolvedTypes.add(card.issueType);
  }

  return {
    isCorrect: true,
    correctGate: card.correctGate,
    pointsAwarded: 10 + comboBonus + kbBonusAwarded,
    kbBonusAwarded,
    nextStreak,
    nextSolvedTypes,
  };
}

export function getSignalSpawnIntervalMs(elapsedSeconds: number): number {
  const t = Math.max(0, Math.min(1, elapsedSeconds / GAME_DURATION_SECONDS));
  return Math.round(2150 - t * 650);
}

export function getSignalFallDurationMs(elapsedSeconds: number): number {
  const t = Math.max(0, Math.min(1, elapsedSeconds / GAME_DURATION_SECONDS));
  return Math.round(7400 - t * 1800);
}

/* ============================================================================
 * 2. SCHEMA GUARDIAN: Pure Game Logic
 * ============================================================================ */

export type ClaimValidity = 'VALID' | 'INVALID';
export type InvalidReason =
  | 'no-source'
  | 'conflicting-dates'
  | 'invented-metric'
  | 'unknown-as-fact';

export interface ClaimBlobData {
  id: number;
  text: string;
  sourceLabel: string | null;
  confidenceLabel: string | null;
  validity: ClaimValidity;
  invalidReason: InvalidReason | null;
  issueBadge: string;
}

interface ClaimTemplate {
  text: string;
  sourceLabel: string | null;
  confidenceLabel: string | null;
  validity: ClaimValidity;
  invalidReason: InvalidReason | null;
  issueBadge: string;
}

export const CLAIM_TEMPLATES: ClaimTemplate[] = [
  // VALID claims (source + confidence)
  {
    text: '220–250 cases/mo',
    sourceLabel: 'Case log',
    confidenceLabel: 'High',
    validity: 'VALID',
    invalidReason: null,
    issueBadge: 'Source + Conf.',
  },
  {
    text: 'B.A. Economics, 2015',
    sourceLabel: 'MGU record',
    confidenceLabel: 'Verified',
    validity: 'VALID',
    invalidReason: null,
    issueBadge: 'Source + Conf.',
  },
  {
    text: 'DGCA drone pilot',
    sourceLabel: 'Dec 2023 cert',
    confidenceLabel: 'Verified',
    validity: 'VALID',
    invalidReason: null,
    issueBadge: 'Source + Conf.',
  },
  {
    text: 'BusFactor MVP live',
    sourceLabel: 'GitHub repo',
    confidenceLabel: 'Direct',
    validity: 'VALID',
    invalidReason: null,
    issueBadge: 'Source + Conf.',
  },
  {
    text: 'Autodesk tenure ended',
    sourceLabel: 'Sep 2025 note',
    confidenceLabel: 'High',
    validity: 'VALID',
    invalidReason: null,
    issueBadge: 'Source + Conf.',
  },
  {
    text: 'Cisco cert earned',
    sourceLabel: 'Jun 2023 PDF',
    confidenceLabel: 'High',
    validity: 'VALID',
    invalidReason: null,
    issueBadge: 'Source + Conf.',
  },
  // INVALID: no-source
  {
    text: 'Saves 18 hrs/week',
    sourceLabel: null,
    confidenceLabel: 'Medium',
    validity: 'INVALID',
    invalidReason: 'no-source',
    issueBadge: 'No source',
  },
  {
    text: 'Support queue halved',
    sourceLabel: null,
    confidenceLabel: null,
    validity: 'INVALID',
    invalidReason: 'no-source',
    issueBadge: 'No source',
  },
  // INVALID: conflicting-dates
  {
    text: 'Joined 2022 & 2024',
    sourceLabel: 'Two notes',
    confidenceLabel: 'Low',
    validity: 'INVALID',
    invalidReason: 'conflicting-dates',
    issueBadge: 'Dates clash',
  },
  {
    text: 'Shipped Mar vs Nov',
    sourceLabel: 'Draft log',
    confidenceLabel: 'Low',
    validity: 'INVALID',
    invalidReason: 'conflicting-dates',
    issueBadge: 'Dates clash',
  },
  // INVALID: invented-metric
  {
    text: '99.99% AI accuracy',
    sourceLabel: 'Guess',
    confidenceLabel: 'Unbacked',
    validity: 'INVALID',
    invalidReason: 'invented-metric',
    issueBadge: 'Invented metric',
  },
  {
    text: '4.8× faster ROI',
    sourceLabel: 'Slide deck',
    confidenceLabel: 'Est. only',
    validity: 'INVALID',
    invalidReason: 'invented-metric',
    issueBadge: 'Invented metric',
  },
  // INVALID: unknown-as-fact
  {
    text: 'Budget is approved',
    sourceLabel: 'Status: UNKNOWN',
    confidenceLabel: 'Stated as fact',
    validity: 'INVALID',
    invalidReason: 'unknown-as-fact',
    issueBadge: 'UNKNOWN as fact',
  },
  {
    text: 'Client signed off',
    sourceLabel: 'No email found',
    confidenceLabel: 'UNKNOWN → fact',
    validity: 'INVALID',
    invalidReason: 'unknown-as-fact',
    issueBadge: 'UNKNOWN as fact',
  },
];

export function generateClaimBlob(
  id: number,
  rng: () => number = Math.random
): ClaimBlobData {
  const validPool = CLAIM_TEMPLATES.filter((c) => c.validity === 'VALID');
  const invalidPool = CLAIM_TEMPLATES.filter((c) => c.validity === 'INVALID');

  const pickInvalid = rng() < 0.56;
  const pool = pickInvalid ? invalidPool : validPool;
  const template = pool[Math.floor(rng() * pool.length)] ?? pool[0];

  return {
    id,
    ...template,
  };
}

export interface SchemaActionResult {
  isGood: boolean;
  pointsAwarded: number;
  missAdded: boolean;
  nextStreak: number;
  feedbackLabel: string;
}

export function evaluateClaimTap(
  blob: ClaimBlobData,
  currentStreak: number
): SchemaActionResult {
  if (blob.validity === 'INVALID') {
    const nextStreak = currentStreak + 1;
    const bonus = Math.min(nextStreak - 1, 5) * 2;
    return {
      isGood: true,
      pointsAwarded: 12 + bonus,
      missAdded: false,
      nextStreak,
      feedbackLabel: 'Blocked!',
    };
  }
  return {
    isGood: false,
    pointsAwarded: 0,
    missAdded: true,
    nextStreak: 0,
    feedbackLabel: 'Valid claim!',
  };
}

export function evaluateClaimCrossGate(
  blob: ClaimBlobData,
  currentStreak: number
): SchemaActionResult {
  if (blob.validity === 'VALID') {
    const nextStreak = currentStreak + 1;
    const bonus = Math.min(nextStreak - 1, 5) * 2;
    return {
      isGood: true,
      pointsAwarded: 10 + bonus,
      missAdded: false,
      nextStreak,
      feedbackLabel: 'Passed!',
    };
  }
  return {
    isGood: false,
    pointsAwarded: 0,
    missAdded: true,
    nextStreak: 0,
    feedbackLabel: 'Slipped in!',
  };
}

export function getSchemaSpawnIntervalMs(elapsedSeconds: number): number {
  const t = Math.max(0, Math.min(1, elapsedSeconds / GAME_DURATION_SECONDS));
  return Math.round(2100 - t * 620);
}

export function getSchemaDriftDurationMs(elapsedSeconds: number): number {
  const t = Math.max(0, Math.min(1, elapsedSeconds / GAME_DURATION_SECONDS));
  return Math.round(7000 - t * 1700);
}
