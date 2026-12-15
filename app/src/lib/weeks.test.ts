import assert from 'node:assert/strict';
import { test } from 'node:test';

import { startOfWeek, streakWeeks, weekday } from './weeks.ts';

// Runs with TZ=America/New_York (see the test script) so daylight-saving changes are exercised.
const d = (y: number, m: number, day: number, h = 12) => new Date(y, m - 1, day, h);

test('weekday is Monday-first', () => {
  assert.equal(weekday(d(2026, 12, 14)), 0); // Monday
  assert.equal(weekday(d(2026, 12, 20)), 6); // Sunday
});

test('startOfWeek is local Monday midnight, also across a DST change', () => {
  assert.deepEqual(startOfWeek(d(2026, 12, 17)), new Date(2026, 11, 14));
  assert.deepEqual(startOfWeek(d(2026, 12, 20, 23)), new Date(2026, 11, 14));
  // US clocks spring forward on Sunday 8 March 2026: the week still starts at Monday 00:00, not 23:00.
  assert.deepEqual(startOfWeek(d(2026, 3, 8)), new Date(2026, 2, 2));
  assert.deepEqual(startOfWeek(d(2026, 3, 9)), new Date(2026, 2, 9));
});

test('streak counts consecutive weeks, including this week once trained', () => {
  const now = d(2026, 12, 16);
  assert.equal(streakWeeks([], now), 0);
  assert.equal(streakWeeks([d(2026, 12, 14)], now), 1);
  assert.equal(streakWeeks([d(2026, 12, 14), d(2026, 12, 9), d(2026, 12, 1)], now), 3);
  // A gap breaks it.
  assert.equal(streakWeeks([d(2026, 12, 14), d(2026, 11, 25)], now), 1);
});

test('an untrained current week keeps last week\'s streak alive', () => {
  assert.equal(streakWeeks([d(2026, 12, 8), d(2026, 12, 1)], d(2026, 12, 16)), 2);
  assert.equal(streakWeeks([d(2026, 12, 1)], d(2026, 12, 16)), 0);
});

test('streak survives the DST week boundary', () => {
  assert.equal(streakWeeks([d(2026, 3, 10), d(2026, 3, 4), d(2026, 2, 24)], d(2026, 3, 11)), 3);
});
