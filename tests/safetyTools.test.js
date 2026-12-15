import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatMedicalSummary,
  calculateRemainingSeconds,
  formatTimerClock,
  SosStrobeController
} from '../src/utils/safetyTools.js';
import { smsService } from '../src/services/smsService.js';

test('safetyTools - formatMedicalSummary formats non-empty medical fields cleanly', () => {
  const empty = formatMedicalSummary({});
  assert.equal(empty, '');

  const summary = formatMedicalSummary({
    bloodGroup: 'O+',
    allergies: 'Penicillin',
    conditions: 'Asthma',
    medications: '',
    emergencyNote: 'Near Jubilee Hills'
  });

  assert.match(summary, /Blood: O\+/);
  assert.match(summary, /Allergies: Penicillin/);
  assert.match(summary, /Conditions: Asthma/);
  assert.match(summary, /Note: Near Jubilee Hills/);
  assert.equal(summary.includes('Meds:'), false);
});

test('safetyTools - Check-In timer calculates remaining seconds and clock format', () => {
  const now = 1000000;
  assert.equal(calculateRemainingSeconds(now + 125000, now), 125);
  assert.equal(calculateRemainingSeconds(now - 5000, now), 0);
  assert.equal(formatTimerClock(125), '02:05');
  assert.equal(formatTimerClock(0), '00:00');
});

test('safetyTools - SosStrobeController starts and stops cleanly', async () => {
  const states = [];
  const controller = new SosStrobeController((on) => states.push(on));
  await controller.start();
  assert.equal(controller.isActive, true);
  await controller.stop();
  assert.equal(controller.isActive, false);
  assert.equal(states[states.length - 1], false);
});

test('smsService - buildEmergencyMessage appends Medical ID when provided', () => {
  const msg = smsService.buildEmergencyMessage({
    userName: 'Sai',
    alertType: 'Safe Walk Check-In Expired',
    location: { latitude: 17.385, longitude: 78.4867 },
    lang: 'en',
    medicalSummary: 'Blood: B+ | Allergies: None'
  });

  assert.match(msg, /Medical ID: Blood: B\+ \| Allergies: None/);
  assert.match(msg, /17\.385,78\.4867/);
});

