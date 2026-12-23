import { track } from '@vercel/analytics';

export type FunnelEventName =
  | 'act_view'
  | 'wisp_collect'
  | 'game_complete'
  | 'brief_open'
  | 'contact_click';

export type AnalyticsPayload = Record<string, string | number | boolean>;

export interface RecordedFunnelEvent {
  name: FunnelEventName;
  props: AnalyticsPayload;
  timestamp: number;
}

const STICKY_CTA_CHAPTERS = new Set(['systems', 'lab', 'credits']);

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
 * Fire a Vercel Analytics custom event safely (never throws if blocked or offline).
 * Also emits a lightweight DOM CustomEvent for local diagnostics without blocking rendering.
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

  try {
    track(name, payload);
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

  return record;
}
