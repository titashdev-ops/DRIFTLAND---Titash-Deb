import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CLAIM_TEMPLATES,
  GAME_DURATION_SECONDS,
  GAME_FUN_CAPTION,
  LUMEN_BONUS_PER_GAME,
  SCHEMA_GUARDIAN_END_COPY,
  SIGNAL_STORM_END_COPY,
  computeComboMultiplier,
  computeLumenTotal,
  evaluateClaimCrossGate,
  evaluateClaimTap,
  evaluateSignalMove,
  formatComboMultiplier,
  generateClaimBlob,
  generateSignalCard,
  isPerfectGameRun,
  markGameCompleted,
  readBestScore,
  resolveSignalGate,
  saveBestScore,
  type IssueType,
  type StorageLike,
} from './games.ts';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
  };
}

test('game constants match the 30-second, +15 Lumen, and caption spec', () => {
  assert.equal(GAME_DURATION_SECONDS, 30);
  assert.equal(LUMEN_BONUS_PER_GAME, 15);
  assert.equal(GAME_FUN_CAPTION, 'Scores are for fun, not benchmarks.');
  assert.equal(SIGNAL_STORM_END_COPY, '220–250 real cases a month. This is that reflex.');
  assert.equal(SCHEMA_GUARDIAN_END_COPY, 'One claim, one source, one confidence.');
});

test('best scores persist monotonically in storage', () => {
  const store = createMemoryStorage();
  assert.equal(readBestScore('k', store), 0);
  assert.equal(saveBestScore('k', 42, store), 42);
  assert.equal(saveBestScore('k', 18, store), 42);
  assert.equal(saveBestScore('k', 88, store), 88);
  assert.equal(readBestScore('k', store), 88);
});

test('Lumen bonus awards +15 once per completed game up to +30 total', () => {
  const initial = { signalStormDone: false, schemaGuardianDone: false };
  assert.equal(computeLumenTotal(initial), 0);

  const after1 = markGameCompleted(initial, 'signal-storm');
  assert.equal(after1.bonusAwarded, 15);
  assert.equal(computeLumenTotal(after1.nextState), 15);

  // Replaying Signal Storm does not double-count Lumen
  const replay1 = markGameCompleted(after1.nextState, 'signal-storm');
  assert.equal(replay1.bonusAwarded, 0);
  assert.equal(computeLumenTotal(replay1.nextState), 15);

  const after2 = markGameCompleted(after1.nextState, 'schema-guardian');
  assert.equal(after2.bonusAwarded, 15);
  assert.equal(computeLumenTotal(after2.nextState), 30);
});

test('Signal Storm precedence resolves ESCALATE > NORMALIZE > SOLVE', () => {
  assert.equal(
    resolveSignalGate({ highImpact: false, slaRisk: false, crossesSystems: false }),
    'SOLVE'
  );
  assert.equal(
    resolveSignalGate({ highImpact: false, slaRisk: false, crossesSystems: true }),
    'NORMALIZE'
  );
  assert.equal(
    resolveSignalGate({ highImpact: true, slaRisk: false, crossesSystems: true }),
    'ESCALATE'
  );
  assert.equal(
    resolveSignalGate({ highImpact: false, slaRisk: true, crossesSystems: false }),
    'ESCALATE'
  );
});

test('Signal Storm scoring rewards streaks and KB bonus on repeat SOLVE', () => {
  const card = {
    id: 1,
    issueType: 'licensing' as IssueType,
    headline: 'Seat expired',
    hasKnownSop: true,
    crossesSystems: false,
    systemPair: null,
    highImpact: false,
    slaRisk: false,
    correctGate: 'SOLVE' as const,
    flags: ['Known SOP'],
  };

  const first = evaluateSignalMove(card, 'SOLVE', 0, new Set());
  assert.equal(first.isCorrect, true);
  assert.equal(first.pointsAwarded, 10);
  assert.equal(first.kbBonusAwarded, 0);
  assert.equal(first.nextStreak, 1);
  assert.equal(first.nextSolvedTypes.has('licensing'), true);

  const repeat = evaluateSignalMove(card, 'SOLVE', 1, first.nextSolvedTypes);
  assert.equal(repeat.isCorrect, true);
  assert.equal(repeat.kbBonusAwarded, 8);
  assert.equal(repeat.pointsAwarded, 10 + 2 + 8);
  assert.equal(repeat.nextStreak, 2);

  const miss = evaluateSignalMove(card, 'ESCALATE', 2, repeat.nextSolvedTypes);
  assert.equal(miss.isCorrect, false);
  assert.equal(miss.pointsAwarded, 0);
  assert.equal(miss.nextStreak, 0);
});

test('Signal Storm card generator covers all 3 gates with clear flags', () => {
  let seed = 0.05;
  const rng = () => {
    seed = (seed + 0.13) % 1;
    return seed;
  };
  const gates = new Set<string>();
  for (let i = 0; i < 40; i += 1) {
    const c = generateSignalCard(i, rng);
    gates.add(c.correctGate);
    assert.ok(c.flags.length > 0);
  }
  assert.ok(gates.has('SOLVE'));
  assert.ok(gates.has('NORMALIZE'));
  assert.ok(gates.has('ESCALATE'));
});

test('Schema Guardian claim templates include all invalid reasons and valid claims', () => {
  const reasons = new Set(
    CLAIM_TEMPLATES.filter((c) => c.validity === 'INVALID').map((c) => c.invalidReason)
  );
  assert.ok(reasons.has('no-source'));
  assert.ok(reasons.has('conflicting-dates'));
  assert.ok(reasons.has('invented-metric'));
  assert.ok(reasons.has('unknown-as-fact'));

  const valid = CLAIM_TEMPLATES.filter((c) => c.validity === 'VALID');
  assert.ok(valid.length >= 4);
  for (const v of valid) {
    assert.ok(v.sourceLabel);
    assert.ok(v.confidenceLabel);
  }
});

test('Schema Guardian evaluates tap and gate-cross accurately', () => {
  const invalid = generateClaimBlob(1, () => 0.1);
  assert.equal(invalid.validity, 'INVALID');
  const tapInvalid = evaluateClaimTap(invalid, 1);
  assert.equal(tapInvalid.isGood, true);
  assert.equal(tapInvalid.missAdded, false);
  assert.equal(tapInvalid.nextStreak, 2);

  const leakInvalid = evaluateClaimCrossGate(invalid, 2);
  assert.equal(leakInvalid.isGood, false);
  assert.equal(leakInvalid.missAdded, true);
  assert.equal(leakInvalid.nextStreak, 0);

  const valid = generateClaimBlob(2, () => 0.9);
  assert.equal(valid.validity, 'VALID');
  const passValid = evaluateClaimCrossGate(valid, 0);
  assert.equal(passValid.isGood, true);
  assert.equal(passValid.missAdded, false);
  assert.equal(passValid.nextStreak, 1);

  const blockValid = evaluateClaimTap(valid, 2);
  assert.equal(blockValid.isGood, false);
  assert.equal(blockValid.missAdded, true);
  assert.equal(blockValid.nextStreak, 0);
});

test('combo multiplier scales cleanly with streak and perfect run detects zero-miss completion', () => {
  assert.equal(computeComboMultiplier(0), 1);
  assert.equal(computeComboMultiplier(1), 1);
  assert.equal(formatComboMultiplier(1), '1.0×');
  assert.equal(formatComboMultiplier(3), '1.4×');
  assert.equal(formatComboMultiplier(6), '2.0×');
  assert.equal(formatComboMultiplier(12), '2.0×');

  assert.equal(
    isPerfectGameRun({ misses: 0, completed: true, handledCount: 8 }),
    true
  );
  assert.equal(
    isPerfectGameRun({ misses: 1, completed: true, handledCount: 8 }),
    false
  );
  assert.equal(
    isPerfectGameRun({ misses: 0, completed: false, handledCount: 8 }),
    false
  );
  assert.equal(
    isPerfectGameRun({ misses: 0, completed: true, handledCount: 0 }),
    false
  );
});
