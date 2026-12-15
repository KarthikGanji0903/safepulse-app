import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatIncidentDateTime,
  getFormattedCurrentDate,
  getFormattedCurrentTime,
  normalizeIncidentsList
} from '../src/utils/incidentFormatter.js';

test('Incident Formatter - Formats date in date/month/year order (DD/MM/YYYY)', () => {
  // Test specific date: 27th October 2026, 16:10:00 (4:10 PM)
  const testDate = new Date(2026, 9, 27, 16, 10, 15);
  const formatted = formatIncidentDateTime(testDate);

  // Must start with 27/10/2026
  assert.ok(formatted.startsWith('27/10/2026'), `Expected 27/10/2026 prefix, got: ${formatted}`);
  assert.ok(formatted.includes('04:10:15 PM'), `Expected time, got: ${formatted}`);
});

test('Incident Formatter - Handles Firestore Timestamp objects without Invalid Date', () => {
  const firestoreTimestamp = {
    seconds: 1793098200, // around Oct 2026
    nanoseconds: 0
  };
  const formatted = formatIncidentDateTime(firestoreTimestamp);

  assert.notEqual(formatted, 'Invalid Date');
  assert.ok(/^\d{2}\/\d{2}\/\d{4}, \d{2}:\d{2}:\d{2} (AM|PM)$/.test(formatted));
});

test('Incident Formatter - Handles undefined/null gracefully with current date/month/year', () => {
  const formattedNull = formatIncidentDateTime(null);
  const formattedUndefined = formatIncidentDateTime(undefined);

  assert.notEqual(formattedNull, 'Invalid Date');
  assert.notEqual(formattedUndefined, 'Invalid Date');
  assert.ok(/^\d{2}\/\d{2}\/\d{4}/.test(formattedNull));
  assert.ok(/^\d{2}\/\d{2}\/\d{4}/.test(formattedUndefined));
});

test('Incident Formatter - Assigns sequential IDs starting from 1 to so on', () => {
  const rawMockIncidents = [
    { id: 'INC-10620', type: 'VOICE_DISTRESS', createdAt: '2026-10-27T10:00:00.000Z' },
    { id: 'INC-12055', type: 'FALL', createdAt: '2026-10-27T10:05:00.000Z' },
    { id: 'INC-14185', type: 'FALL', createdAt: '2026-10-27T10:10:00.000Z' },
    { id: 'INC-15247', type: 'FALL', createdAt: '2026-10-27T10:15:00.000Z' }
  ];

  const normalized = normalizeIncidentsList(rawMockIncidents);

  assert.equal(normalized.length, 4);
  assert.equal(normalized[0].id, '1');
  assert.equal(normalized[1].id, '2');
  assert.equal(normalized[2].id, '3');
  assert.equal(normalized[3].id, '4');

  // Verify timestamps are in date/month/year format
  assert.ok(/^\d{2}\/\d{2}\/\d{4}/.test(normalized[0].formattedTimestamp));
  assert.notEqual(normalized[0].formattedTimestamp, 'Invalid Date');
});
