import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ISLAND_WAYPOINTS_3D,
  MAX_DESCENT_DURATION_MS,
  REDUCED_MOTION_DESCENT_MS,
  buildMailtoHref,
  buildThreeFieldMailtoHref,
  clampLumen,
  clearBriefDraft,
  computeScrollProgress,
  formatBriefSummary,
  getCameraPoseAtProgress,
  getDescentDurationMs,
  getDreamLayerMode,
  isSoftwareRendererString,
  readBriefDraft,
  resolveActiveChapterIndex,
  resolveTargetHash,
  shouldShowDescentPreloader,
  writeBriefDraft,
} from './flight';
import {
  CONTACT_LINKS,
  LAB_FOOTNOTE,
  LAB_GALLERY_ITEMS,
  OFFERS,
  OFFERS_PRICING_LINE,
  OPERATOR_COPY_VERBATIM,
  PRODUCTION_URL,
  SITE_URL,
  TIMELINE_WAYPOINTS,
} from '../data/world';
import { BUILDER_ISLANDS } from '../data/builderIslands';

test('preloader shows only on fresh session without autostart', () => {
  assert.equal(shouldShowDescentPreloader(null, ''), true);
  assert.equal(shouldShowDescentPreloader('0', ''), true);
  assert.equal(shouldShowDescentPreloader('1', ''), false);
  assert.equal(shouldShowDescentPreloader(null, '?autostart=1'), false);
  assert.equal(shouldShowDescentPreloader(null, '?view=debug&autostart=1'), false);
});

test('preloader durations respect <= 1.2s ceiling and reduced motion', () => {
  assert.equal(getDescentDurationMs(false) <= 1200, true);
  assert.equal(getDescentDurationMs(false), MAX_DESCENT_DURATION_MS);
  assert.equal(getDescentDurationMs(true), REDUCED_MOTION_DESCENT_MS);
});

test('scroll progress clamps accurately between 0 and 1', () => {
  assert.equal(computeScrollProgress(0, 900, 900), 0);
  assert.equal(computeScrollProgress(-120, 3000, 900), 0);
  assert.equal(computeScrollProgress(1050, 3000, 900), 0.5);
  assert.equal(computeScrollProgress(2400, 3000, 900), 1);
});

test('active chapter tracks DOM section tops along viewport probe line', () => {
  const tops = [0, 900, 1800, 2700, 3600];
  assert.equal(resolveActiveChapterIndex(0, 900, tops), 0);
  assert.equal(resolveActiveChapterIndex(600, 900, tops), 1);
  assert.equal(resolveActiveChapterIndex(1600, 900, tops), 2);
  assert.equal(resolveActiveChapterIndex(3400, 900, tops), 4);
});

test('lumen meter clamps values cleanly to 0..100', () => {
  assert.equal(clampLumen(-10), 0);
  assert.equal(clampLumen(0), 0);
  assert.equal(clampLumen(42.6), 43);
  assert.equal(clampLumen(150), 100);
  assert.equal(clampLumen(Number.NaN), 0);
});

test('mailto builder produces encoded URI with recipient, subject, and body', () => {
  const href = buildMailtoHref('titashdev@gmail.com', {
    name: 'Asha',
    email: 'asha@example.com',
    topic: 'Workflow audit',
    message: 'Looking for help structuring support evidence.',
  });
  assert.equal(href.startsWith('mailto:titashdev@gmail.com?'), true);
  assert.equal(href.includes('Workflow%20audit'), true);
  assert.equal(href.includes('Asha'), true);
});

test('Act I verbatim copy and 10 chronological waypoints stay intact', () => {
  assert.equal(
    OPERATOR_COPY_VERBATIM,
    "Economics degree, 2015. Then the unglamorous education: healthcare queues at Firstsource, financial-services disputes at Concentrix, and 220–250 enterprise cases a month on the Autodesk desk: licensing, access, escalations, documentation, a 24-hour clock. That desk taught me where systems actually break. Since September 2025 I build the systems myself: BusFactor.fyi, ClientOS, CareerOS, and this world. Same instinct as the support desk: make hidden work visible, then show the evidence."
  );
  assert.equal(TIMELINE_WAYPOINTS.length, 10);
  assert.equal(TIMELINE_WAYPOINTS[0].period, '2012–15');
  assert.equal(TIMELINE_WAYPOINTS[5].label, 'Senior Consultant, CIEL HR Services (deputed to LTIMindtree, Autodesk engagement)');
  assert.equal(TIMELINE_WAYPOINTS[9].period, 'Sep 2026');
});

test('dream layer mode disables WebGL on mobile, coarse pointers, reduced motion, and failure', () => {
  assert.equal(
    getDreamLayerMode({ viewportWidth: 1440, isCoarsePointer: false, prefersReducedMotion: false }),
    'webgl'
  );
  assert.equal(
    getDreamLayerMode({ viewportWidth: 390, isCoarsePointer: false, prefersReducedMotion: false }),
    'mobile-parallax'
  );
  assert.equal(
    getDreamLayerMode({ viewportWidth: 1200, isCoarsePointer: true, prefersReducedMotion: false }),
    'mobile-parallax'
  );
  assert.equal(
    getDreamLayerMode({ viewportWidth: 1440, isCoarsePointer: false, prefersReducedMotion: true }),
    'static-sky'
  );
  assert.equal(
    getDreamLayerMode({ viewportWidth: 1440, isCoarsePointer: false, prefersReducedMotion: false, webglFailed: true }),
    'static-sky'
  );
});

test('software renderer string detection identifies SwiftShader and llvmpipe', () => {
  assert.equal(isSoftwareRendererString('ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device))'), true);
  assert.equal(isSoftwareRendererString('llvmpipe (LLVM 15.0.7, 256 bits)'), true);
  assert.equal(isSoftwareRendererString('Apple M2 Pro'), false);
});

test('six floating islands descend monotonically with smooth camera pose', () => {
  assert.equal(ISLAND_WAYPOINTS_3D.length, 6);
  for (let i = 1; i < ISLAND_WAYPOINTS_3D.length; i += 1) {
    assert.equal(ISLAND_WAYPOINTS_3D[i].position[1] < ISLAND_WAYPOINTS_3D[i - 1].position[1], true);
  }
  const start = getCameraPoseAtProgress(0);
  const mid = getCameraPoseAtProgress(0.5);
  const end = getCameraPoseAtProgress(1);
  assert.equal(start.islandIndex, 0);
  assert.equal(end.islandIndex, 5);
  assert.equal(start.position[1] > mid.position[1], true);
  assert.equal(mid.position[1] > end.position[1], true);
});

test('Act II has six unique islands, one honesty label each, valid links, and no forbidden copy', () => {
  assert.equal(BUILDER_ISLANDS.length, 6);
  const ids = new Set(BUILDER_ISLANDS.map((item) => item.id));
  assert.equal(ids.size, 6);
  assert.equal(ids.has('command-matrix' as never), false);

  for (const island of BUILDER_ISLANDS) {
    assert.equal(island.honestyLabel.trim().length > 0, true);
    const serialized = JSON.stringify(island);
    assert.equal(/UNVERIFIED/i.test(serialized), false);
    assert.equal(/\[[A-Z_]+\]/.test(serialized), false);
  }

  assert.equal(
    BUILDER_ISLANDS[0].links?.some((l) => l.href === 'https://bus-factor-risk-anal-1g9y.bolt.host/'),
    true
  );
  assert.equal(
    BUILDER_ISLANDS[0].links?.some((l) => l.href === 'https://github.com/titashdev-ops/Repo-Risk-Intelligence'),
    true
  );
  assert.equal(BUILDER_ISLANDS[3].links?.length, 3);
  assert.equal(BUILDER_ISLANDS[4].cta?.href, 'mailto:titashdev@gmail.com?subject=CNC%20memo');
});

test('3-field brief summary, mailto URI, and draft persistence work cleanly', () => {
  const store = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
  };

  const draft = {
    offer: 'Working prototype spike',
    stuck: 'Onboarding triage drops context across tools.',
    constraint: '2 weeks, TypeScript only',
    email: 'founder@acme.co',
  };
  writeBriefDraft(mockStorage, draft);
  assert.deepEqual(readBriefDraft(mockStorage), draft);

  const summary = formatBriefSummary(draft, 'titashdev@gmail.com');
  assert.equal(summary.includes('To: titashdev@gmail.com'), true);
  assert.equal(summary.includes('Offer: Working prototype spike'), true);
  assert.equal(summary.includes("What's stuck: Onboarding triage drops context across tools."), true);
  assert.equal(summary.includes('Constraint: 2 weeks, TypeScript only'), true);
  assert.equal(summary.includes('Reply email: founder@acme.co'), true);

  const mailto = buildThreeFieldMailtoHref('titashdev@gmail.com', draft);
  assert.equal(mailto.startsWith('mailto:titashdev@gmail.com?'), true);
  assert.equal(mailto.includes('Working%20prototype%20spike'), true);
  assert.equal(mailto.includes('founder%40acme.co'), true);

  clearBriefDraft(mockStorage);
  assert.equal(readBriefDraft(mockStorage).stuck, '');
});

test('Act IV drift-gallery and Offers catalog match requested copy with no raw placeholders', () => {
  assert.equal(LAB_GALLERY_ITEMS.length, 3);
  assert.equal(
    LAB_GALLERY_ITEMS[0].href,
    'https://github.com/titashdev-ops/Repo-Risk-Intelligence'
  );
  assert.equal(LAB_GALLERY_ITEMS[1].actionKind, 'vault');
  assert.equal(
    LAB_GALLERY_ITEMS[2].title,
    'DRIFTLANDS itself: built with Google AI Studio, shipped via GitHub'
  );
  assert.equal(LAB_FOOTNOTE, 'Predecessor portfolio: command-matrix, retired.');

  assert.equal(OFFERS.length, 4);
  assert.equal(OFFERS[0].lead, true);
  assert.equal(OFFERS[0].title, 'Working prototype spike');
  assert.equal(OFFERS[0].detail, 'a scoped build proof in 2–3 weeks, not a full product.');
  assert.equal(OFFERS[1].title, 'Architecture review');
  assert.equal(OFFERS[1].detail, "where it bends, what I'd change first.");
  assert.equal(OFFERS[2].title, 'Client discovery workflow');
  assert.equal(OFFERS[3].title, 'AI pipeline design');
  assert.equal(OFFERS_PRICING_LINE, 'Scoped on brief.');

  const serialized = JSON.stringify({ LAB_GALLERY_ITEMS, OFFERS, CONTACT_LINKS });
  assert.equal(/UNVERIFIED/i.test(serialized), false);
  assert.equal(/\[[A-Z_]+\]/.test(serialized), false);
});

test('voice contract: verbatim hooks, zero ban-list words, zero Decision/Outcome prose prefixes', () => {
  const expectedHooks = [
    "Find the person your repo can't afford to lose.",
    'Growth work, run like a product.',
    'Enter the facts once. Stop contradicting yourself.',
    'Pose feedback on a phone. The camera never leaves the device.',
    'One narrow wedge, phased capital, export-first.',
    'Research → audience → deal flow.',
  ];
  assert.deepEqual(
    BUILDER_ISLANDS.map((island) => island.quote),
    expectedHooks
  );

  for (const island of BUILDER_ISLANDS) {
    assert.equal(/\b(Decision|Outcome):/i.test(island.body), false);
  }

  const allCopy = JSON.stringify({
    OPERATOR_COPY_VERBATIM,
    BUILDER_ISLANDS,
    LAB_GALLERY_ITEMS,
    LAB_FOOTNOTE,
    OFFERS,
    OFFERS_PRICING_LINE,
  });
  const banList = /\b(leverage|seamless|elevate|unlock|unlocked|journey|world-class|cutting-edge|in today's|dreamworld|archipelago)\b/i;
  assert.equal(banList.test(allCopy), false);
  assert.equal(allCopy.includes('!'), false);
  assert.equal(allCopy.includes('—'), false);
});

test('PRODUCTION_URL placeholder and resolveTargetHash keep SEO and hash sync aligned', () => {
  assert.equal(SITE_URL, PRODUCTION_URL);
  assert.equal(PRODUCTION_URL.startsWith('https://'), true);
  assert.equal(resolveTargetHash('operator', 'busfactor'), 'operator');
  assert.equal(resolveTargetHash('builder', 'physio-suite'), 'physio-suite');
  assert.equal(resolveTargetHash('builder', null), 'builder');
  assert.equal(resolveTargetHash('credits', 'busfactor'), 'credits');
});


