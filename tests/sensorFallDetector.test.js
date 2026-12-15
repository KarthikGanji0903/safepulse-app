import test from 'node:test';
import assert from 'node:assert/strict';
import { SensorFallDetector } from '../src/utils/sensorFallDetector.js';

test('SensorFallDetector - normal gravity resting motion does not trigger fall or shake', () => {
  let fallCount = 0;
  let shakeCount = 0;
  const detector = new SensorFallDetector({
    onFallDetected: () => { fallCount += 1; },
    onShakeDetected: () => { shakeCount += 1; }
  });

  detector.processAcceleration(0, 9.8, 0, 100000);
  detector.processAcceleration(0.4, 9.7, 0.2, 100300);
  assert.equal(fallCount, 0);
  assert.equal(shakeCount, 0);
});

test('SensorFallDetector - free fall followed by impact triggers fall detection', () => {
  let fallEvent = null;
  const detector = new SensorFallDetector({
    onFallDetected: (evt) => { fallEvent = evt; }
  });

  // Weightlessness / free-fall dip (< 4.2 m/s^2)
  detector.processAcceleration(0.5, 1.0, 0.5, 200000);
  // Impact spike (> 22 m/s^2) within 800ms
  detector.processAcceleration(18.0, 16.0, 5.0, 200350);

  assert.ok(fallEvent !== null, 'Fall event should fire on free-fall + impact');
  assert.ok(fallEvent.magnitude > 22);
});

test('SensorFallDetector - 3 rapid shakes within 2.2s triggers 3x Shake-to-SOS', () => {
  let shakeEvent = null;
  let fallTriggered = false;
  const detector = new SensorFallDetector({
    onFallDetected: () => { fallTriggered = true; },
    onShakeDetected: (evt) => { shakeEvent = evt; }
  });

  // 3 peaks above 21.5 m/s^2 (under severe impact threshold 27.0) spaced >= 250ms apart
  detector.processAcceleration(22.5, 0, 0, 300000);
  detector.processAcceleration(23.0, 0, 0, 300350);
  assert.equal(shakeEvent, null, 'Should not fire on 2 shakes');
  detector.processAcceleration(22.8, 0, 0, 300700);

  assert.equal(fallTriggered, false, 'Should trigger shake, not fall');
  assert.ok(shakeEvent !== null, 'Should fire on 3rd shake');
  assert.match(shakeEvent.source, /Shake-to-SOS/);
});

