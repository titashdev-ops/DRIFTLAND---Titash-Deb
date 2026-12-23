import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AURORA_VAULT_COPY_VERBATIM,
  KONAMI_SEQUENCE,
  TOTAL_WISPS,
  WISPS,
  advanceKonamiProgress,
  collectWisp,
  computeCombinedLumen,
  isVaultUnlocked,
  readCollectedWisps,
  readLucidMode,
  writeCollectedWisps,
  writeLucidMode,
} from './secrets.ts';
import type { StorageLike } from './games.ts';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
  };
}

test('five wisps exist with unique IDs and exact required whispers', () => {
  assert.equal(WISPS.length, TOTAL_WISPS);
  assert.equal(new Set(WISPS.map((w) => w.id)).size, 5);
  const whispers = WISPS.map((w) => w.whisper);
  assert.ok(whispers.includes('Deb is the public name; Dev is the builder alias.'));
  assert.ok(whispers.includes('DGCA-certified drone pilot.'));
  assert.ok(whispers.includes('Triage discipline from healthcare and financial-services operations.'));
  assert.ok(whispers.includes("I built a dependency-risk product because I've lived hidden dependency."));
  assert.ok(whispers.includes('The 220–250 cases-a-month reflex.'));
});

test('collecting wisps deduplicates and unlocks Aurora Vault only at 5/5', () => {
  const first = collectWisp([], 'wisp-act-0');
  assert.equal(first.added, true);
  assert.equal(first.count, 1);

  const dup = collectWisp(first.nextWisps, 'wisp-act-0');
  assert.equal(dup.added, false);
  assert.equal(dup.count, 1);
  assert.equal(isVaultUnlocked(dup.nextWisps), false);

  let current = dup.nextWisps;
  for (const w of WISPS.slice(1)) {
    current = collectWisp(current, w.id).nextWisps;
  }
  assert.equal(current.length, 5);
  assert.equal(isVaultUnlocked(current), true);

  const store = createMemoryStorage();
  writeCollectedWisps(current, store);
  assert.deepEqual(readCollectedWisps(store), current);
});

test('combined Lumen meter sums scroll (20) + wisps (50) + games (30) to exactly 100', () => {
  assert.equal(
    computeCombinedLumen({
      scrollProgress: 0,
      wispsCount: 0,
      games: { signalStormDone: false, schemaGuardianDone: false },
    }),
    0
  );

  assert.equal(
    computeCombinedLumen({
      scrollProgress: 0.5,
      wispsCount: 2,
      games: { signalStormDone: true, schemaGuardianDone: false },
    }),
    10 + 20 + 15
  );

  assert.equal(
    computeCombinedLumen({
      scrollProgress: 1,
      wispsCount: 5,
      games: { signalStormDone: true, schemaGuardianDone: true },
    }),
    100
  );
});

test('Konami code triggers on exact sequence and survives overlapping ArrowUp', () => {
  let idx = 0;
  let triggered = false;
  for (const key of KONAMI_SEQUENCE) {
    const res = advanceKonamiProgress(idx, key);
    idx = res.nextIndex;
    triggered = res.triggered;
  }
  assert.equal(triggered, true);
  assert.equal(idx, 0);

  // Uppercase B/A also works
  idx = 0;
  for (const key of [...KONAMI_SEQUENCE.slice(0, 8), 'B', 'A']) {
    const res = advanceKonamiProgress(idx, key);
    idx = res.nextIndex;
    triggered = res.triggered;
  }
  assert.equal(triggered, true);

  // Extra leading ArrowUp keeps progress at 2
  const r1 = advanceKonamiProgress(0, 'ArrowUp');
  const r2 = advanceKonamiProgress(r1.nextIndex, 'ArrowUp');
  const r3 = advanceKonamiProgress(r2.nextIndex, 'ArrowUp');
  assert.equal(r3.nextIndex, 2);
});

test('Lucid Mode preference persists cleanly and Aurora Vault copy stays verbatim', () => {
  const store = createMemoryStorage();
  assert.equal(readLucidMode(store), false);
  writeLucidMode(true, store);
  assert.equal(readLucidMode(store), true);
  writeLucidMode(false, store);
  assert.equal(readLucidMode(store), false);

  assert.ok(
    AURORA_VAULT_COPY_VERBATIM.includes(
      'The Career Canonical Knowledge Base is the fact base: identity, chronology, skills, evidence.'
    )
  );
  assert.ok(
    AURORA_VAULT_COPY_VERBATIM.includes(
      'concepts stay in the vault until they earn an island.'
    )
  );
});
