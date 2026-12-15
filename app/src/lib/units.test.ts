import assert from 'node:assert/strict';
import { test } from 'node:test';

import { formatCompact, formatSet, formatWeight, fromDisplay, oneRepMax, platesPerSide, toDisplay, warmupSets } from './units.ts';

const LB = 0.45359237;

test('kg ↔ lb round-trips to 0.1', () => {
  assert.equal(toDisplay(100, 'kg'), 100);
  assert.equal(toDisplay(100, 'lb'), 220.5);
  assert.equal(toDisplay(fromDisplay(225, 'lb'), 'lb'), 225);
});

test('Epley 1RM', () => {
  assert.equal(oneRepMax(100, 1), 100);
  assert.equal(oneRepMax(100, 0), 100);
  assert.equal(Math.round(oneRepMax(100, 5) * 10) / 10, 116.7);
});

test('plates per side in kg', () => {
  const plates = [25, 20, 15, 10, 5, 2.5, 1.25];
  assert.deepEqual(platesPerSide(100, 20, plates, 'kg'), { plates: [25, 15], remainder: 0, bar: 20 });
  assert.deepEqual(platesPerSide(20, 20, plates, 'kg').plates, []);
  assert.deepEqual(platesPerSide(10, 20, plates, 'kg').plates, []);
  // 101 kg needs 0.5 per side, which these plates can't make.
  const odd = platesPerSide(101, 20, plates, 'kg');
  assert.deepEqual(odd.plates, [25, 15]);
  assert.equal(odd.remainder, 0.5);
});

test('plates per side in lb work in exact pound plates', () => {
  const plates = [45, 35, 25, 10, 5, 2.5].map((p) => p * LB);
  assert.deepEqual(platesPerSide(225 * LB, 45 * LB, plates, 'lb'), { plates: [45, 45], remainder: 0, bar: 45 });
  assert.deepEqual(platesPerSide(135 * LB, 45 * LB, plates, 'lb').plates, [45]);
  assert.deepEqual(platesPerSide(185 * LB, 45 * LB, plates, 'lb').plates, [45, 25]);
});

test('warm-up ramp stays below the working weight and skips duplicates', () => {
  assert.deepEqual(warmupSets(100, 20, 2.5), [
    { weight: 20, reps: 10 },
    { weight: 40, reps: 5 },
    { weight: 60, reps: 3 },
    { weight: 80, reps: 2 },
  ]);
  assert.deepEqual(warmupSets(20, 20, 2.5), []);
  // Light work weights collapse onto the bar.
  assert.deepEqual(warmupSets(30, 20, 2.5), [{ weight: 20, reps: 10 }, { weight: 25, reps: 2 }]);
});

test('set and weight labels', () => {
  assert.equal(formatWeight(null, 'kg'), '–');
  assert.equal(formatWeight(62.5, 'kg'), '62.5 kg');
  assert.equal(formatSet(0, 12, 'kg'), '12 reps');
  assert.equal(formatSet(100, 5, 'kg'), '100 × 5');
  assert.equal(formatSet(100, null, 'kg'), '100 × –');
  assert.equal(formatSet(null, null, 'kg', 45), '45s');
  assert.equal(formatSet(0, null, 'kg', 90), '1:30');
  assert.equal(formatSet(20, null, 'kg', 45), '20 kg × 45s');
  assert.equal(formatSet(20, null, 'lb', 45), '44.1 lb × 45s');
});

test('compact numbers', () => {
  assert.equal(formatCompact(950), '950');
  assert.equal(formatCompact(9_999.4), '9,999');
  assert.equal(formatCompact(19_465), '19.5k');
  assert.equal(formatCompact(1_164_985), '1.2M');
});

test('small plates stay exact (1.25 kg is not 1.3)', () => {
  const plates = [25, 20, 15, 10, 5, 2.5, 1.25];
  assert.deepEqual(platesPerSide(22.5, 20, plates, 'kg'), { plates: [1.25], remainder: 0, bar: 20 });
  assert.deepEqual(platesPerSide(25, 20, plates, 'kg').plates, [2.5]);
  assert.deepEqual(platesPerSide(102.5, 20, plates, 'kg').plates, [25, 15, 1.25]);
  // 2.5 lb plates in pounds.
  assert.deepEqual(platesPerSide(50 * LB, 45 * LB, [45, 25, 10, 5, 2.5].map((p) => p * LB), 'lb').plates, [2.5]);
});

test('zero-sized plates are ignored instead of looping forever', () => {
  assert.deepEqual(platesPerSide(30, 20, [0, 5], 'kg').plates, [5]);
});
