import test from 'node:test';
import assert from 'node:assert/strict';

const VALID_TRANSITIONS = {
  IDLE: ['SUSPECTED', 'CONFIRMED'],
  SUSPECTED: ['COUNTDOWN', 'CANCELLED', 'CONFIRMED'],
  COUNTDOWN: ['CANCELLED', 'CONFIRMED'],
  CANCELLED: ['RESOLVED'],
  CONFIRMED: ['NOTIFYING'],
  NOTIFYING: ['NOTIFIED', 'PARTIALLY_NOTIFIED', 'FAILED'],
  NOTIFIED: ['RESOLVED'],
  PARTIALLY_NOTIFIED: ['RESOLVED'],
  FAILED: ['RESOLVED', 'NOTIFYING'],
  RESOLVED: []
};

function isValidTransition(current, next) {
  if (!current) return true;
  return (VALID_TRANSITIONS[current] || []).includes(next);
}

test('State Machine - validates allowed normal lifecycle', () => {
  assert.ok(isValidTransition('IDLE', 'SUSPECTED'));
  assert.ok(isValidTransition('SUSPECTED', 'COUNTDOWN'));
  assert.ok(isValidTransition('COUNTDOWN', 'CONFIRMED'));
  assert.ok(isValidTransition('CONFIRMED', 'NOTIFYING'));
  assert.ok(isValidTransition('NOTIFYING', 'NOTIFIED'));
  assert.ok(isValidTransition('NOTIFIED', 'RESOLVED'));
});

test('State Machine - validates cancellation branch', () => {
  assert.ok(isValidTransition('COUNTDOWN', 'CANCELLED'));
  assert.ok(isValidTransition('CANCELLED', 'RESOLVED'));
});

test('State Machine - rejects illegal transitions', () => {
  assert.equal(isValidTransition('IDLE', 'NOTIFIED'), false);
  assert.equal(isValidTransition('RESOLVED', 'COUNTDOWN'), false);
  assert.equal(isValidTransition('CANCELLED', 'CONFIRMED'), false);
});
