import assert from 'node:assert/strict';
import { test } from 'node:test';

import { formatSeconds, isTimed } from './measure.ts';

test('stretching, cardio and listed holds are timed', () => {
  assert.equal(isTimed({ id: 'Anything', category: 'stretching' }), true);
  assert.equal(isTimed({ id: 'Anything', category: 'cardio' }), true);
  assert.equal(isTimed({ id: 'Plank', category: 'strength' }), true);
  assert.equal(isTimed({ id: 'Farmers_Walk', category: 'strongman' }), true);
});

test('strength and custom exercises are not timed', () => {
  assert.equal(isTimed({ id: 'Barbell_Squat', category: 'strength' }), false);
  assert.equal(isTimed({ id: 'custom:abc', category: 'strength' }), false);
});

test('seconds labels', () => {
  assert.equal(formatSeconds(45), '45s');
  assert.equal(formatSeconds(90), '1:30');
  assert.equal(formatSeconds(120), '2:00');
});
