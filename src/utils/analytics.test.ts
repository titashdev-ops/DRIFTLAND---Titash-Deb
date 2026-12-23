import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeAnalyticsProps,
  shouldShowStickyMiniCta,
  trackFunnelEvent,
} from './analytics';

test('sticky mini-CTA appears strictly after Act II and persists to Credits', () => {
  assert.equal(shouldShowStickyMiniCta('operator'), false);
  assert.equal(shouldShowStickyMiniCta('builder'), false);
  assert.equal(shouldShowStickyMiniCta('systems'), true);
  assert.equal(shouldShowStickyMiniCta('lab'), true);
  assert.equal(shouldShowStickyMiniCta('credits'), true);
});

test('normalizeAnalyticsProps strips null/undefined and preserves primitives', () => {
  const cleaned = normalizeAnalyticsProps({
    act: 'systems',
    count: 3,
    bonus: true,
    empty: null,
    missing: undefined,
  });
  assert.deepEqual(cleaned, { act: 'systems', count: 3, bonus: true });
});

test('trackFunnelEvent returns normalized record for all five funnel events without throwing', () => {
  const names = [
    'act_view',
    'wisp_collect',
    'game_complete',
    'brief_open',
    'contact_click',
  ] as const;

  for (const name of names) {
    const rec = trackFunnelEvent(name, { ok: true, id: 'test' });
    assert.equal(rec.name, name);
    assert.deepEqual(rec.props, { ok: true, id: 'test' });
    assert.ok(rec.timestamp > 0);
  }
});
