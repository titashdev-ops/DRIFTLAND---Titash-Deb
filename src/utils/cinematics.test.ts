import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BASE_CAMERA_FOV,
  CONSTELLATION_DRAW_SECONDS,
  CREDITS_PULLBACK_POSE,
  DOLLY_ZOOM_DURATION_MS,
  EXPLODED_SPRING,
  GAME_JUICE,
  ISLAND_INSPECT_LAYERS,
  LUCID_GRAVITY_FLIP_SECONDS,
  WEATHER_PALETTES,
  advanceGravityFlip,
  computeAfterimageDamp,
  computeAudioDustScale,
  computeChromaticAberrationOffset,
  computeConstellationDashState,
  computeFocusDistanceNorm,
  computeUnfoldPose,
  createAdaptiveQualityState,
  getComboCatchFrequency,
  resolveActBoundaryTransition,
  resolveWeatherPalette,
  sampleDollyZoom,
  stepAdaptiveQuality,
  weatherCrossfadeAlpha,
} from './cinematics';

test('weather resolves distinct palettes per act and Lucid overrides to indigo aurora', () => {
  assert.equal(resolveWeatherPalette('operator', false, true).id, 'descent');
  assert.equal(resolveWeatherPalette('operator', false, false).label, 'Morning Gold');
  assert.equal(resolveWeatherPalette('builder', false, false).label, 'Noon');
  assert.equal(resolveWeatherPalette('systems', false, false).label, 'Rose Dusk');
  assert.equal(resolveWeatherPalette('lab', false, false).label, 'Soft Evening');
  assert.equal(resolveWeatherPalette('credits', false, false).label, 'Soft Evening');
  assert.equal(resolveWeatherPalette('builder', true, false).id, 'lucid');
  assert.equal(WEATHER_PALETTES.lucid.top, '#141A33');
  assert.equal(WEATHER_PALETTES.lucid.auroraStrength, 1.0);
});

test('weather crossfade alpha settles smoothly over 1.5s', () => {
  const frameAlpha = weatherCrossfadeAlpha(1 / 60, 1.5);
  assert.ok(frameAlpha > 0.02 && frameAlpha < 0.06);
  const fullAlpha = weatherCrossfadeAlpha(1.5, 1.5);
  assert.ok(fullAlpha > 0.94 && fullAlpha <= 1);
  assert.equal(weatherCrossfadeAlpha(0, 1.5), 0);
});

test('Act II -> III dolly-zoom pulses FOV 42 -> 60 -> 42 while dollying in over 1.2s', () => {
  assert.equal(DOLLY_ZOOM_DURATION_MS, 1200);
  const start = sampleDollyZoom(0);
  assert.equal(start.active, false);
  assert.equal(start.fov, BASE_CAMERA_FOV);
  assert.equal(start.zOffset, 0);

  const peak = sampleDollyZoom(600);
  assert.equal(peak.active, true);
  assert.equal(Math.round(peak.fov), 60);
  assert.ok(peak.zOffset < -3.0);

  const end = sampleDollyZoom(1200);
  assert.equal(end.active, false);
  assert.equal(end.fov, BASE_CAMERA_FOV);
  assert.equal(end.zOffset, 0);
});

test('rack-focus distance normalizes cleanly and Credits pullback frames full archipelago', () => {
  const d1 = computeFocusDistanceNorm(12, 0.2, 140);
  const d2 = computeFocusDistanceNorm(42, 0.2, 140);
  assert.ok(d1 > 0.05 && d1 < 0.15);
  assert.ok(d2 > d1);
  assert.ok(CREDITS_PULLBACK_POSE.position[2] >= 36);
});

test('paper-plane unfold transitions cleanly from plane to full floating island', () => {
  const folded = computeUnfoldPose(0);
  const mid = computeUnfoldPose(0.5);
  const open = computeUnfoldPose(1);
  assert.equal(folded.planeOpacity, 1);
  assert.ok(folded.islandScale < 0.2);
  assert.ok(mid.islandScale > folded.islandScale);
  assert.equal(open.planeOpacity, 0);
  assert.equal(Math.round(open.islandScale * 100) / 100, 1);
});

test('arcade game juice constants and combo pitch-up progression match spec', () => {
  assert.equal(GAME_JUICE.hitStopMs, 50);
  assert.equal(GAME_JUICE.shakePx, 4);
  assert.equal(GAME_JUICE.shakeDurationMs, 120);
  assert.equal(GAME_JUICE.catchParticleCount, 12);
  assert.ok(getComboCatchFrequency(1) < getComboCatchFrequency(3));
  assert.ok(getComboCatchFrequency(3) < getComboCatchFrequency(8));
  assert.equal(getComboCatchFrequency(20), getComboCatchFrequency(10));
});

test('cloud-corridor transitions fire once per downward act boundary and never on scroll-up re-entry', () => {
  const crossed = new Set<string>();
  const b1 = resolveActBoundaryTransition('operator', 'builder', crossed);
  assert.deepEqual(b1, { triggered: true, boundaryId: 'operator->builder' });

  // Scroll up back into operator: must not trigger
  const up = resolveActBoundaryTransition('builder', 'operator', crossed);
  assert.deepEqual(up, { triggered: false, boundaryId: null });

  // Scroll down again over operator -> builder: already crossed, never re-triggers
  const repeat = resolveActBoundaryTransition('operator', 'builder', crossed);
  assert.deepEqual(repeat, { triggered: false, boundaryId: null });

  const b2 = resolveActBoundaryTransition('builder', 'systems', crossed);
  assert.deepEqual(b2, { triggered: true, boundaryId: 'builder->systems' });
  const b3 = resolveActBoundaryTransition('systems', 'lab', crossed);
  assert.deepEqual(b3, { triggered: true, boundaryId: 'systems->lab' });
  const b4 = resolveActBoundaryTransition('lab', 'credits', crossed);
  assert.deepEqual(b4, { triggered: true, boundaryId: 'lab->credits' });
});

test('exploded view defines 260/22 spring and part labels for all six islands', () => {
  assert.deepEqual(EXPLODED_SPRING, { stiffness: 260, damping: 22 });
  assert.equal(ISLAND_INSPECT_LAYERS.length, 6);
  for (const parts of ISLAND_INSPECT_LAYERS) {
    assert.ok(parts.length >= 3);
    assert.ok(parts.every((p) => p.label.length > 0 && p.labelAnchor.length === 3));
  }
});

test('velocity lens computes ChromaticAberration and AfterimagePass damp cleanly', () => {
  assert.equal(computeChromaticAberrationOffset(0), 0);
  assert.ok(Math.abs(computeChromaticAberrationOffset(20) - 0.0008) < 1e-9);
  assert.equal(computeChromaticAberrationOffset(-100), 0.0015);
  assert.equal(computeAfterimageDamp(40), 0);
  assert.equal(computeAfterimageDamp(-40), 0);
  assert.equal(computeAfterimageDamp(41), 0.55);
  assert.equal(computeAfterimageDamp(-55), 0.55);
});

test('Lucid gravity flip rotates z toward pi over 2.5s and reverts smoothly on exit', () => {
  assert.equal(LUCID_GRAVITY_FLIP_SECONDS, 2.5);
  const half = advanceGravityFlip(0, true, 1.25);
  assert.ok(Math.abs(half.progress - 0.5) < 1e-6);
  assert.ok(Math.abs(half.rotationZ - Math.PI * 0.5) < 1e-6);

  const full = advanceGravityFlip(half.progress, true, 1.25);
  assert.equal(full.progress, 1);
  assert.ok(Math.abs(full.rotationZ - Math.PI) < 1e-6);

  const reverted = advanceGravityFlip(full.progress, false, 2.5);
  assert.equal(reverted.progress, 0);
  assert.equal(reverted.rotationZ, 0);
});

test('Credits constellation dashOffset sweeps over 1.8s and sound dust modulates +-20%', () => {
  assert.equal(CONSTELLATION_DRAW_SECONDS, 1.8);
  const start = computeConstellationDashState(0, 80);
  const end = computeConstellationDashState(1, 80);
  assert.ok(start.dashOffset > 80);
  assert.equal(end.dashOffset, 0);

  assert.equal(computeAudioDustScale(0.9, false), 1.0);
  assert.equal(computeAudioDustScale(0, true), 0.8);
  assert.ok(Math.abs(computeAudioDustScale(1, true) - 1.2) < 1e-9);
});

test('adaptive quality downgrades <48fps for 3s (DoF -> Bloom -> dpr 1) and restores >56fps for 5s', () => {
  let state = createAdaptiveQualityState();
  assert.equal(state.tier, 'high');

  // Drop FPS to 35 for 3.2 seconds -> drops to no-dof
  for (let i = 0; i < 32; i += 1) {
    state = stepAdaptiveQuality(state, 35, 0.1);
  }
  assert.equal(state.tier, 'no-dof');

  // Stay below 48fps another 3.2 seconds -> drops to no-bloom
  for (let i = 0; i < 32; i += 1) {
    state = stepAdaptiveQuality(state, 35, 0.1);
  }
  assert.equal(state.tier, 'no-bloom');

  // Stay below 48fps another 3.2 seconds -> drops to dpr-1
  for (let i = 0; i < 32; i += 1) {
    state = stepAdaptiveQuality(state, 35, 0.1);
  }
  assert.equal(state.tier, 'dpr-1');

  // Recover >56fps for 5.5 seconds -> restores one tier up to no-bloom
  for (let i = 0; i < 55; i += 1) {
    state = stepAdaptiveQuality(state, 60, 0.1);
  }
  assert.equal(state.tier, 'no-bloom');
});
