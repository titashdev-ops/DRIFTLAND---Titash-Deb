import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getQueuedAnalyticsCount,
  isAnalyticsMounted,
  markAnalyticsMounted,
  normalizeAnalyticsProps,
  resetAnalyticsForTests,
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

test('analytics events queue before mount and flush FIFO when Analytics mounts', () => {
  const delivered: Array<{ name: string; props: Record<string, unknown> }> = [];
  resetAnalyticsForTests((name, props) => {
    delivered.push({ name, props });
  });

  assert.equal(isAnalyticsMounted(), false);
  trackFunnelEvent('act_view', { act: 'operator' });
  trackFunnelEvent('wisp_collect', { wisp_id: 'wisp-act-0', count: 1 });
  assert.equal(getQueuedAnalyticsCount(), 2);
  assert.equal(delivered.length, 0);

  const flushed = markAnalyticsMounted();
  assert.equal(isAnalyticsMounted(), true);
  assert.equal(getQueuedAnalyticsCount(), 0);
  assert.equal(flushed.length, 2);
  assert.deepEqual(
    delivered.map((d) => d.name),
    ['act_view', 'wisp_collect']
  );

  // Subsequent events emit immediately once mounted
  trackFunnelEvent('brief_open', { source: 'topbar' });
  assert.equal(delivered.length, 3);
  assert.equal(delivered[2].name, 'brief_open');
});

test('trackFunnelEvent returns normalized record for all funnel events including error_boundary without throwing', () => {
  resetAnalyticsForTests(null);
  markAnalyticsMounted();

  const names = [
    'act_view',
    'wisp_collect',
    'game_complete',
    'brief_open',
    'contact_click',
    'error_boundary',
  ] as const;

  for (const name of names) {
    const rec = trackFunnelEvent(name, { ok: true, id: 'test', component: 'RootErrorBoundary' });
    assert.equal(rec.name, name);
    assert.deepEqual(rec.props, { ok: true, id: 'test', component: 'RootErrorBoundary' });
    assert.ok(rec.timestamp > 0);
  }
});
