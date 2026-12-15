import assert from 'node:assert/strict';
import { test } from 'node:test';

import { addDays, formatClock, formatDuration, formatRest, startOfDay } from './format.ts';

test('addDays moves calendar days across DST, keeping the time', () => {
  // US clocks spring forward on 8 March 2026; 24-hour arithmetic would land on 23:00 or 01:00.
  assert.deepEqual(addDays(new Date(2026, 2, 7, 9, 30), 1), new Date(2026, 2, 8, 9, 30));
  assert.deepEqual(addDays(new Date(2026, 2, 9), -7), new Date(2026, 2, 2));
  assert.deepEqual(addDays(new Date(2026, 10, 2), -1), new Date(2026, 10, 1));
});

test('startOfDay is local midnight', () => {
  assert.deepEqual(startOfDay(new Date(2026, 11, 14, 21, 5)), new Date(2026, 11, 14));
});

test('clock', () => {
  assert.equal(formatClock(0), '0:00');
  assert.equal(formatClock(83), '1:23');
  assert.equal(formatClock(3723), '1:02:03');
  assert.equal(formatClock(-5), '0:00');
  assert.equal(formatClock(59.9), '0:59');
});

test('rest and duration labels', () => {
  assert.equal(formatRest(0), 'Off');
  assert.equal(formatRest(45), '45s');
  assert.equal(formatRest(90), '1:30');
  assert.equal(formatRest(120), '2 min');
  assert.equal(formatDuration(10_000), '1 min');
  assert.equal(formatDuration(45 * 60_000), '45 min');
  assert.equal(formatDuration(95 * 60_000), '1h 35m');
});
