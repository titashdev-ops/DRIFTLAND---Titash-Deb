import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LENIS_LERP,
  MAX_GALLERY_SKEW_DEG,
  MOTION_TIERS,
  clampGallerySkew,
  computeCardTilt,
  computeCloudStretch,
  computeFogDensity,
  computeMagneticOffset,
  computeWispGlowProximity,
  splitTextIntoLines,
  stepSpring,
} from './motionSystem';

test('three-tier motion tokens match exact duration and spring specs', () => {
  assert.equal(MOTION_TIERS.scenic.minMs, 1200);
  assert.equal(MOTION_TIERS.scenic.maxMs, 2000);
  assert.equal(MOTION_TIERS.narrative.minMs, 700);
  assert.equal(MOTION_TIERS.narrative.maxMs, 900);
  assert.equal(MOTION_TIERS.narrative.ease, 'cubic-bezier(0.16, 1, 0.3, 1)');
  assert.equal(MOTION_TIERS.narrative.lineStaggerMs, 40);
  assert.equal(MOTION_TIERS.narrative.headingWeightFrom, 500);
  assert.equal(MOTION_TIERS.narrative.headingWeightTo, 750);
  assert.equal(MOTION_TIERS.micro.spring.stiffness, 300);
  assert.equal(MOTION_TIERS.micro.spring.damping, 20);
  assert.equal(MOTION_TIERS.micro.magneticRadiusPx, 80);
  assert.equal(MOTION_TIERS.micro.magneticMaxTravelPx, 8);
  assert.equal(MOTION_TIERS.micro.cardMaxTiltDeg, 2);
  assert.equal(MOTION_TIERS.micro.pressScale, 0.97);
  assert.equal(LENIS_LERP, 0.09);
});

test('gallery skewY clamps strictly within ±2deg', () => {
  assert.equal(clampGallerySkew(0), 0);
  assert.equal(clampGallerySkew(500), MAX_GALLERY_SKEW_DEG);
  assert.equal(clampGallerySkew(-500), -MAX_GALLERY_SKEW_DEG);
  assert.equal(Math.abs(clampGallerySkew(12)) <= 2, true);
});

test('cloud stretch and fog density shift subtly with velocity and settle at zero', () => {
  assert.equal(computeCloudStretch(0), 1);
  assert.equal(computeCloudStretch(12) > 1, true);
  assert.equal(computeCloudStretch(999) <= 1.24, true);

  assert.equal(computeFogDensity(0.015, 0), 0.015);
  assert.equal(computeFogDensity(0.015, 20) > 0.015, true);
  assert.equal(computeFogDensity(0.015, 999) <= 0.0225, true);
});

test('magnetic CTA attracts inside 80px radius and caps travel at 8px', () => {
  const outside = computeMagneticOffset(100, 0, 80, 8);
  assert.deepEqual(outside, { x: 0, y: 0, active: false });

  const inside = computeMagneticOffset(20, 0, 80, 8);
  assert.equal(inside.active, true);
  assert.equal(inside.x > 0 && inside.x <= 8, true);
  assert.equal(inside.y, 0);

  const close = computeMagneticOffset(1, 1, 80, 8);
  assert.equal(Math.hypot(close.x, close.y) <= 8.0001, true);
});

test('card tilt clamps strictly within ±2deg', () => {
  const center = computeCardTilt(0, 0);
  assert.equal(Math.abs(center.rotateX), 0);
  assert.equal(Math.abs(center.rotateY), 0);
  const corner = computeCardTilt(2, -2);
  assert.equal(corner.rotateY, 2);
  assert.equal(corner.rotateX, 2);
});

test('spring stepper settles smoothly toward target without NaN', () => {
  let state = { value: 0, velocity: 0 };
  for (let i = 0; i < 90; i += 1) {
    state = stepSpring(state, 8, 300, 20, 1 / 60);
  }
  assert.equal(Math.abs(state.value - 8) < 0.05, true);
  assert.equal(Number.isFinite(state.velocity), true);
});

test('wisp glow proximity and heading line splitting behave cleanly', () => {
  assert.equal(computeWispGlowProximity(200, 170), 0);
  assert.equal(computeWispGlowProximity(0, 170), 1);
  assert.equal(computeWispGlowProximity(85, 170) > 0, true);

  assert.deepEqual(splitTextIntoLines('The Operator', 3), ['The Operator']);
  assert.deepEqual(splitTextIntoLines('Making hidden work visible.', 2), [
    'Making hidden',
    'work visible.',
  ]);
});
