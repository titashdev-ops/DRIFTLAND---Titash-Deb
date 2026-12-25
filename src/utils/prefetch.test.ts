import test from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveNextActPrefetchTargets,
  type ActChunkKey,
} from './prefetch';

test('resolveNextActPrefetchTargets maps each act sequentially toward Credits', () => {
  assert.deepEqual(resolveNextActPrefetchTargets('operator', false), ['builder']);
  assert.deepEqual(resolveNextActPrefetchTargets('builder', false), ['systems']);
  assert.deepEqual(resolveNextActPrefetchTargets('systems', false), ['lab', 'offers']);
  assert.deepEqual(resolveNextActPrefetchTargets('lab', false), ['offers', 'credits']);
  assert.deepEqual(resolveNextActPrefetchTargets('credits', false), []);
});

test('resolveNextActPrefetchTargets includes Aurora Vault once all 5 wisps are collected', () => {
  assert.deepEqual(resolveNextActPrefetchTargets('systems', true), ['lab', 'vault', 'offers']);
  assert.deepEqual(resolveNextActPrefetchTargets('lab', true), ['vault', 'offers', 'credits']);
  assert.deepEqual(resolveNextActPrefetchTargets('credits', true), ['vault']);

  const allKeys: ActChunkKey[] = ['builder', 'systems', 'lab', 'vault', 'offers', 'credits'];
  for (const key of resolveNextActPrefetchTargets('lab', true)) {
    assert.equal(allKeys.includes(key), true);
  }
});
