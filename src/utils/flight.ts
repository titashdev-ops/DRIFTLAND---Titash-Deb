export const MAX_DESCENT_DURATION_MS = 1150;
export const REDUCED_MOTION_DESCENT_MS = 520;

export function shouldShowDescentPreloader(
  hasSeenInSession: string | null | undefined,
  searchQuery: string
): boolean {
  if (hasSeenInSession === '1') {
    return false;
  }

  try {
    const params = new URLSearchParams(searchQuery);
    if (params.get('autostart') === '1') {
      return false;
    }
  } catch {
    // Ignore malformed query strings and proceed with session check
  }

  return true;
}

export function getDescentDurationMs(prefersReducedMotion: boolean): number {
  return prefersReducedMotion ? REDUCED_MOTION_DESCENT_MS : MAX_DESCENT_DURATION_MS;
}

export function computeScrollProgress(
  scrollY: number,
  scrollHeight: number,
  viewportHeight: number
): number {
  const maxScroll = Math.max(0, scrollHeight - viewportHeight);
  if (maxScroll <= 0) {
    return 0;
  }
  const ratio = scrollY / maxScroll;
  return Math.max(0, Math.min(1, ratio));
}

export function resolveActiveChapterIndex(
  scrollY: number,
  viewportHeight: number,
  sectionTops: number[]
): number {
  if (sectionTops.length === 0) {
    return 0;
  }

  const probeY = scrollY + viewportHeight * 0.36;
  let activeIndex = 0;

  for (let i = 0; i < sectionTops.length; i += 1) {
    if (sectionTops[i] <= probeY) {
      activeIndex = i;
    } else {
      break;
    }
  }

  return activeIndex;
}

export function clampLumen(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.max(0, Math.min(100, Math.round(value)));
}

export interface ProjectBriefInput {
  name: string;
  email: string;
  topic: string;
  message: string;
}

export function buildMailtoHref(recipient: string, input: ProjectBriefInput): string {
  const cleanName = input.name.trim();
  const cleanEmail = input.email.trim();
  const cleanTopic = input.topic.trim() || 'Project inquiry';
  const cleanMessage = input.message.trim();

  const subject = cleanName
    ? `DRIFTLANDS: ${cleanTopic} (${cleanName})`
    : `DRIFTLANDS: ${cleanTopic}`;

  const bodyLines = [
    cleanMessage || 'Hello Titash,',
    '',
    '---',
    cleanName ? `From: ${cleanName}` : null,
    cleanEmail ? `Reply-to: ${cleanEmail}` : null,
    `Topic: ${cleanTopic}`,
  ].filter((line): line is string => line !== null);

  const params = new URLSearchParams({
    subject,
    body: bodyLines.join('\n'),
  });

  return `mailto:${recipient}?${params.toString().replace(/\+/g, '%20')}`;
}

export const BRIEF_DRAFT_STORAGE_KEY = 'driftlands_brief_draft';

export interface ThreeFieldBrief {
  offer: string;
  stuck: string;
  constraint: string;
  email: string;
}

export const EMPTY_BRIEF_DRAFT: ThreeFieldBrief = {
  offer: '',
  stuck: '',
  constraint: '',
  email: '',
};

interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem?: (key: string) => void;
}

export function formatBriefSummary(input: ThreeFieldBrief, recipient: string): string {
  const offer = input.offer.trim();
  const stuck = input.stuck.trim();
  const constraint = input.constraint.trim();
  const email = input.email.trim();

  const lines = [
    `To: ${recipient}`,
    offer ? `Offer: ${offer}` : null,
    `What's stuck: ${stuck || '(add a short note above)'}`,
    `Constraint: ${constraint || '(none specified)'}`,
    `Reply email: ${email || '(add your email above)'}`,
  ].filter((line): line is string => line !== null);

  return lines.join('\n');
}

export function buildThreeFieldMailtoHref(recipient: string, input: ThreeFieldBrief): string {
  const offer = input.offer.trim();
  const stuck = input.stuck.trim();
  const constraint = input.constraint.trim();
  const email = input.email.trim();

  const subject = offer ? `DRIFTLANDS Brief: ${offer}` : 'DRIFTLANDS: Project Brief';
  const bodyLines = [
    'Hello Titash,',
    '',
    offer ? `Offer: ${offer}` : null,
    `What's stuck: ${stuck || '(none)'}`,
    `Constraint: ${constraint || '(none)'}`,
    email ? `Reply-to: ${email}` : null,
  ].filter((line): line is string => line !== null);

  const params = new URLSearchParams({
    subject,
    body: bodyLines.join('\n'),
  });

  return `mailto:${recipient}?${params.toString().replace(/\+/g, '%20')}`;
}

export function readBriefDraft(storage: StorageLike | null | undefined): ThreeFieldBrief {
  if (!storage) {
    return { ...EMPTY_BRIEF_DRAFT };
  }
  try {
    const raw = storage.getItem(BRIEF_DRAFT_STORAGE_KEY);
    if (!raw) {
      return { ...EMPTY_BRIEF_DRAFT };
    }
    const parsed = JSON.parse(raw) as Partial<ThreeFieldBrief>;
    return {
      offer: typeof parsed.offer === 'string' ? parsed.offer : '',
      stuck: typeof parsed.stuck === 'string' ? parsed.stuck : '',
      constraint: typeof parsed.constraint === 'string' ? parsed.constraint : '',
      email: typeof parsed.email === 'string' ? parsed.email : '',
    };
  } catch {
    return { ...EMPTY_BRIEF_DRAFT };
  }
}

export function writeBriefDraft(storage: StorageLike | null | undefined, draft: ThreeFieldBrief): void {
  if (!storage) return;
  try {
    storage.setItem(BRIEF_DRAFT_STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}

export function clearBriefDraft(storage: StorageLike | null | undefined): void {
  if (!storage) return;
  try {
    if (storage.removeItem) {
      storage.removeItem(BRIEF_DRAFT_STORAGE_KEY);
    } else {
      storage.setItem(BRIEF_DRAFT_STORAGE_KEY, JSON.stringify(EMPTY_BRIEF_DRAFT));
    }
  } catch {
    // Ignore storage errors
  }
}

export type DreamLayerMode = 'webgl' | 'mobile-parallax' | 'static-sky';

export interface DreamCapabilityInput {
  viewportWidth: number;
  isCoarsePointer: boolean;
  prefersReducedMotion: boolean;
  webglFailed?: boolean;
}

export function getDreamLayerMode(input: DreamCapabilityInput): DreamLayerMode {
  if (input.prefersReducedMotion) {
    return 'static-sky';
  }
  if (input.viewportWidth < 768 || input.isCoarsePointer) {
    return 'mobile-parallax';
  }
  if (input.webglFailed) {
    return 'static-sky';
  }
  return 'webgl';
}

export function isSoftwareRendererString(gpu: string): boolean {
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}

export interface IslandWaypoint3D {
  id: string;
  label: string;
  position: [number, number, number];
  side: -1 | 1;
  bobSpeed: number;
  bobAmp: number;
  phase: number;
}

/**
 * Six floating islands arranged along a vertical descent path.
 * Alternate wide left/right offsets frame each diorama cleanly beside DOM editorial sections.
 */
export const ISLAND_WAYPOINTS_3D: IslandWaypoint3D[] = [
  { id: 'radar-tree', label: 'Radar & Graph Tree', position: [4.2, 12.6, -2.0], side: 1, bobSpeed: 0.72, bobAmp: 0.24, phase: 0.0 },
  { id: 'growth-turbine', label: 'Growth Turbine', position: [-4.4, 5.8, -2.4], side: -1, bobSpeed: 0.65, bobAmp: 0.26, phase: 1.1 },
  { id: 'linked-pavilions', label: 'Linked Pavilions', position: [4.4, -0.8, -2.3], side: 1, bobSpeed: 0.68, bobAmp: 0.22, phase: 2.3 },
  { id: 'clinic-loop', label: 'Clinic Loop', position: [-4.4, -7.6, -2.2], side: -1, bobSpeed: 0.74, bobAmp: 0.25, phase: 3.4 },
  { id: 'micro-factory', label: 'Micro-Factory', position: [4.4, -14.2, -2.4], side: 1, bobSpeed: 0.62, bobAmp: 0.23, phase: 4.5 },
  { id: 'observatory', label: 'Observatory Tower', position: [-4.2, -20.6, -2.3], side: -1, bobSpeed: 0.58, bobAmp: 0.21, phase: 5.2 },
];

export interface CameraPose {
  position: [number, number, number];
  target: [number, number, number];
  islandIndex: number;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep01(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

/**
 * Pure vertical descent flight curve driven strictly by normalized DOM scroll progress [0, 1].
 * Eases gently between the six island approaches without snapping.
 */
export function getCameraPoseAtProgress(rawProgress: number): CameraPose {
  const progress = Math.max(0, Math.min(1, Number.isFinite(rawProgress) ? rawProgress : 0));
  const count = ISLAND_WAYPOINTS_3D.length;
  const scaled = progress * (count - 1);
  const idx = Math.min(count - 2, Math.floor(scaled));
  const localT = smoothstep01(scaled - idx);

  const a = ISLAND_WAYPOINTS_3D[idx];
  const b = ISLAND_WAYPOINTS_3D[idx + 1];

  const targetX = lerp(a.position[0] * 0.26, b.position[0] * 0.26, localT);
  const targetY = lerp(a.position[1] + 0.85, b.position[1] + 0.85, localT);
  const targetZ = lerp(a.position[2], b.position[2], localT);

  const camX = lerp(-a.side * 0.75, -b.side * 0.75, localT);
  const camY = lerp(a.position[1] + 2.15, b.position[1] + 2.15, localT);
  const camZ = lerp(10.8, 11.4, Math.sin(progress * Math.PI));

  return {
    position: [camX, camY, camZ],
    target: [targetX, targetY, targetZ],
    islandIndex: Math.round(scaled),
  };
}

export function resolveTargetHash(
  activeChapterId: string,
  activeIslandId?: string | null
): string {
  if (activeChapterId === 'builder' && activeIslandId) {
    return activeIslandId;
  }
  return activeChapterId;
}


