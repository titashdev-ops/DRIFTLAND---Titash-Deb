import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BASE_CAMERA_FOV,
  CREDITS_PULLBACK_POSE,
  DOLLY_ZOOM_DURATION_MS,
  GAME_JUICE,
  WEATHER_PALETTES,
  computeFocusDistanceNorm,
  computeUnfoldPose,
  getComboCatchFrequency,
  resolveWeatherPalette,
  sampleDollyZoom,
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
