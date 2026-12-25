import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  ACHIEVEMENTS,
  KONAMI_HINT_TOAST_MESSAGE,
  WISP_CHAPTER_MAP,
  awardAchievements,
  getAchievementIdsForGameResult,
  getAchievementIdsForWispCount,
  readEarnedAchievements,
  readFlightLog,
  readKonamiHintShown,
  recordLucidDiscovered,
  recordVisitedAct,
  resolveNearestUncollectedWispTarget,
  shouldTriggerKonamiHint,
  writeEarnedAchievements,
  writeFlightLog,
  writeKonamiHintShown,
} from './progression';
import { WISPS, collectWisp, isVaultUnlocked } from './secrets';
import { shouldShowDescentPreloader } from './flight';
import type { StorageLike } from './gameMeta';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
  };
}

function createThrowingStorage(): StorageLike {
  return {
    getItem: () => {
      throw new Error('storage blocked');
    },
    setItem: () => {
      throw new Error('storage blocked');
    },
  };
}

test('wisp-act-0 stays reachable in Act I when the preloader is skipped', () => {
  // With ?autostart=1 or preloader already seen, DescentPreloader does not render
  assert.equal(shouldShowDescentPreloader(null, '?autostart=1'), false);
  assert.equal(shouldShowDescentPreloader('1', ''), false);

  const actOperatorPath = path.resolve(process.cwd(), 'src/components/ActOperator.tsx');
  const appPath = path.resolve(process.cwd(), 'src/App.tsx');
  const actOperatorSource = fs.readFileSync(actOperatorPath, 'utf8');
  const appSource = fs.readFileSync(appPath, 'utf8');

  // ActOperator persistently mounts wisp-act-0 outside DescentPreloader
  assert.equal(actOperatorSource.includes('wispId="wisp-act-0"'), true);
  assert.equal(actOperatorSource.includes('data-testid="operator-header-wisp"'), true);
  assert.equal(appSource.includes('<ActOperator'), true);

  // Collecting all 5 wisps starting from ActOperator unlocks Aurora Vault
  let collected = collectWisp([], 'wisp-act-0').nextWisps;
  for (const w of WISPS.filter((item) => item.id !== 'wisp-act-0')) {
    collected = collectWisp(collected, w.id).nextWisps;
  }
  assert.equal(collected.length, 5);
  assert.equal(isVaultUnlocked(collected), true);
});

test('all six achievements earn, deduplicate, and persist safely in localStorage', () => {
  assert.equal(ACHIEVEMENTS.length, 6);
  const expectedTitles = [
    'First Light',
    'Storm Chaser',
    'Perfect Route',
    'Gatekeeper',
    'Lucid Dreamer',
    'Archivist',
  ];
  assert.deepEqual(
    ACHIEVEMENTS.map((a) => a.title),
    expectedTitles
  );

  // Threshold triggers
  assert.deepEqual(getAchievementIdsForWispCount(0), []);
  assert.deepEqual(getAchievementIdsForWispCount(1), ['first-light']);
  assert.deepEqual(getAchievementIdsForWispCount(5), ['first-light', 'archivist']);

  assert.deepEqual(
    getAchievementIdsForGameResult('signal-storm', 149, {
      misses: 1,
      completed: true,
      handledCount: 10,
    }),
    []
  );
  assert.deepEqual(
    getAchievementIdsForGameResult('signal-storm', 150, {
      misses: 0,
      completed: true,
      handledCount: 12,
    }),
    ['storm-chaser', 'perfect-route']
  );
  assert.deepEqual(
    getAchievementIdsForGameResult('schema-guardian', 119, {
      misses: 0,
      completed: true,
      handledCount: 9,
    }),
    []
  );
  assert.deepEqual(
    getAchievementIdsForGameResult('schema-guardian', 120, {
      misses: 1,
      completed: true,
      handledCount: 9,
    }),
    ['gatekeeper']
  );

  // Deduplication
  const first = awardAchievements([], ['first-light', 'storm-chaser', 'first-light']);
  assert.deepEqual(first.nextEarned, ['first-light', 'storm-chaser']);
  assert.equal(first.newlyEarned.length, 2);

  const dup = awardAchievements(first.nextEarned, ['first-light', 'storm-chaser']);
  assert.deepEqual(dup.nextEarned, ['first-light', 'storm-chaser']);
  assert.equal(dup.newlyEarned.length, 0);

  // Persistence roundtrip & corrupt/blocked storage defense
  const store = createMemoryStorage();
  writeEarnedAchievements(first.nextEarned, store);
  assert.deepEqual(readEarnedAchievements(store), ['first-light', 'storm-chaser']);

  store.setItem('driftlands_achievements', '["first-light","bogus","first-light","archivist"]');
  assert.deepEqual(readEarnedAchievements(store), ['first-light', 'archivist']);

  store.setItem('driftlands_achievements', '{bad-json');
  assert.deepEqual(readEarnedAchievements(store), []);

  const broken = createThrowingStorage();
  writeEarnedAchievements(['first-light'], broken);
  assert.deepEqual(readEarnedAchievements(broken), []);
});

test('flight log persists visited acts, deduplicates chapters, and survives storage errors', () => {
  const store = createMemoryStorage();
  assert.deepEqual(readFlightLog(store), { visitedActs: [], lucidDiscovered: false });

  let state = readFlightLog(store);
  const v1 = recordVisitedAct(state, 'operator');
  assert.equal(v1.changed, true);
  state = v1.nextState;

  const v1Dup = recordVisitedAct(state, 'operator');
  assert.equal(v1Dup.changed, false);

  state = recordVisitedAct(state, 'builder').nextState;
  state = recordVisitedAct(state, 'systems').nextState;
  const lucidRes = recordLucidDiscovered(state);
  assert.equal(lucidRes.changed, true);
  state = lucidRes.nextState;

  const lucidDup = recordLucidDiscovered(state);
  assert.equal(lucidDup.changed, false);

  writeFlightLog(state, store);
  assert.deepEqual(readFlightLog(store), {
    visitedActs: ['operator', 'builder', 'systems'],
    lucidDiscovered: true,
  });

  // Malformed data sanitizes invalid chapter IDs & duplicates
  store.setItem(
    'driftlands_flight_log',
    JSON.stringify({ visitedActs: ['operator', 'unknown', 'lab', 'operator'], lucidDiscovered: 1 })
  );
  assert.deepEqual(readFlightLog(store), {
    visitedActs: ['operator', 'lab'],
    lucidDiscovered: true,
  });

  const broken = createThrowingStorage();
  writeFlightLog(state, broken);
  assert.deepEqual(readFlightLog(broken), { visitedActs: [], lucidDiscovered: false });
});

test('wisp compass points to nearest uncollected wisp and triggers 3-wisp Konami hint once', () => {
  assert.equal(Object.keys(WISP_CHAPTER_MAP).length, 5);

  // At operator with no wisps collected -> points 'here'
  const atOperator = resolveNearestUncollectedWispTarget('operator', []);
  assert.ok(atOperator);
  assert.equal(atOperator.direction, 'here');
  assert.equal(atOperator.targetChapterId, 'operator');

  // After Act I wisps collected -> points down to builder
  const afterAct1 = resolveNearestUncollectedWispTarget('operator', ['wisp-act-0', 'wisp-act-1']);
  assert.ok(afterAct1);
  assert.equal(afterAct1.direction, 'down');
  assert.equal(afterAct1.targetChapterId, 'builder');

  // At lab after lab wisp is collected -> nearest remaining wisp is upward
  const upward = resolveNearestUncollectedWispTarget('lab', [
    'wisp-act-0',
    'wisp-act-1',
    'wisp-act-4',
    'wisp-act-3',
  ]);
  assert.ok(upward);
  assert.equal(upward.direction, 'up');
  assert.equal(upward.targetChapterId, 'builder');

  // All 5 wisps collected -> returns null
  const allDone = resolveNearestUncollectedWispTarget(
    'credits',
    WISPS.map((w) => w.id)
  );
  assert.equal(allDone, null);

  // 3-wisp Konami hint fires strictly once
  assert.equal(KONAMI_HINT_TOAST_MESSAGE, 'The old code still works here.');
  const store = createMemoryStorage();
  assert.equal(readKonamiHintShown(store), false);
  assert.equal(shouldTriggerKonamiHint(2, readKonamiHintShown(store)), false);
  assert.equal(shouldTriggerKonamiHint(3, readKonamiHintShown(store)), true);
  writeKonamiHintShown(true, store);
  assert.equal(readKonamiHintShown(store), true);
  assert.equal(shouldTriggerKonamiHint(4, readKonamiHintShown(store)), false);
});
