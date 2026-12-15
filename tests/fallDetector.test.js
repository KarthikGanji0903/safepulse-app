import test from 'node:test';
import assert from 'node:assert/strict';
import { FallDetector, generateSimulatedLandmarks } from '../src/utils/fallDetector.js';

test('FallDetector - upright standing posture produces low risk', () => {
  const detector = new FallDetector();
  const standingLandmarks = generateSimulatedLandmarks('STANDING');
  
  const result = detector.analyze(standingLandmarks, 1000);
  assert.equal(result.isFallDetected, false);
  assert.equal(result.posture, 'UPRIGHT');
  assert.ok(result.riskScore < 50, 'Risk score should be below 50% for standing');
});

test('FallDetector - bending posture classification', () => {
  const detector = new FallDetector();
  const bendingLandmarks = generateSimulatedLandmarks('BENDING');
  
  const result = detector.analyze(bendingLandmarks, 1000);
  assert.equal(result.isFallDetected, false);
  assert.equal(result.posture, 'BENDING');
});

test('FallDetector - collapsed recumbent posture triggers fall after temporal window', () => {
  const detector = new FallDetector({ temporalThresholdMs: 1000 });
  const fallenLandmarks = generateSimulatedLandmarks('COLLAPSED');
  
  // First frame when falling occurs
  const initial = detector.analyze(fallenLandmarks, 1000);
  assert.equal(initial.isFallDetected, false, 'Should not immediately trigger on single frame');
  assert.equal(initial.posture, 'RECUMBENT_COLLAPSED');
  
  // 500ms later (still under temporal threshold)
  const mid = detector.analyze(fallenLandmarks, 1500);
  assert.equal(mid.isFallDetected, false);

  // 1200ms later (temporal window exceeded)
  const confirmed = detector.analyze(fallenLandmarks, 2200);
  assert.equal(confirmed.isFallDetected, true, 'Should trigger confirmed fall after temporal persistence');
  assert.ok(confirmed.confidence >= 0.75, 'Confidence should reflect fall certainty');
});
