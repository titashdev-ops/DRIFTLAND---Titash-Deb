import { track } from '@vercel/analytics';

export type FunnelEventName =
  | 'act_view'
  | 'wisp_collect'
  | 'game_complete'
  | 'brief_open'
  | 'contact_click'
  | 'error_boundary';

export type AnalyticsPayload = Record<string, string | number | boolean>;

export interface RecordedFunnelEvent {
  name: FunnelEventName;
  props: AnalyticsPayload;
  timestamp: number;
}

const STICKY_CTA_CHAPTERS = new Set(['systems', 'lab', 'credits']);

let analyticsMounted = false;
const queuedEvents: RecordedFunnelEvent[] = [];
let customTrackImpl: ((name: FunnelEventName, props: AnalyticsPayload) => void) | null = null;

function emitTrackedEvent(record: RecordedFunnelEvent): void {
  try {
    if (customTrackImpl) {
      customTrackImpl(record.name, record.props);
    } else {
      track(record.name, record.props);
    }
  } catch {
    // Ignore ad-blocker or offline failures gracefully
  }

  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    try {
      window.dispatchEvent(new CustomEvent('driftlands:analytics', { detail: record }));
    } catch {
      // Ignore synthetic event errors
    }
  }
}

/**
 * Pure helper: sticky mini-CTA "Start a project" appears after Act II and persists to Credits.
 */
export function shouldShowStickyMiniCta(activeChapterId: string): boolean {
  return STICKY_CTA_CHAPTERS.has(activeChapterId);
}

/**
 * Sanitize event payloads to primitive values accepted by Vercel Analytics custom events.
 */
export function normalizeAnalyticsProps(
  props: Record<string, string | number | boolean | null | undefined>
): AnalyticsPayload {
  const clean: AnalyticsPayload = {};
  for (const [key, val] of Object.entries(props)) {
    if (val === undefined || val === null) continue;
    if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') {
      clean[key] = val;
    }
  }
  return clean;
}

/**
 * Queue analytics events before <Analytics /> mounts, and flush them FIFO once mounted.
 */
export function trackFunnelEvent(
  name: FunnelEventName,
  props: Record<string, string | number | boolean | null | undefined> = {}
): RecordedFunnelEvent {
  const payload = normalizeAnalyticsProps(props);
  const record: RecordedFunnelEvent = {
    name,
    props: payload,
    timestamp: Date.now(),
  };

  if (!analyticsMounted) {
    queuedEvents.push(record);
    return record;
  }

  emitTrackedEvent(record);
  return record;
}

/**
 * Mark Vercel Analytics mounted and flush any queued early events in FIFO order.
 */
export function markAnalyticsMounted(): RecordedFunnelEvent[] {
  analyticsMounted = true;
  if (queuedEvents.length === 0) {
    return [];
  }
  const flushed = queuedEvents.splice(0, queuedEvents.length);
  for (const record of flushed) {
    emitTrackedEvent(record);
  }
  return flushed;
}

export function isAnalyticsMounted(): boolean {
  return analyticsMounted;
}

export function getQueuedAnalyticsCount(): number {
  return queuedEvents.length;
}

export function resetAnalyticsForTests(
  impl?: ((name: FunnelEventName, props: AnalyticsPayload) => void) | null
): void {
  analyticsMounted = false;
  queuedEvents.length = 0;
  customTrackImpl = impl ?? null;
}
