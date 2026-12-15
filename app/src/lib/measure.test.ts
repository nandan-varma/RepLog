import assert from 'node:assert/strict';
import { test } from 'node:test';

import { formatSeconds, isTimed, setIsTimed } from './measure.ts';

test('stretching, cardio and listed holds are timed', () => {
  assert.equal(isTimed({ id: 'Anything', category: 'stretching' }), true);
  assert.equal(isTimed({ id: 'Anything', category: 'cardio' }), true);
  assert.equal(isTimed({ id: 'Plank', category: 'strength' }), true);
  assert.equal(isTimed({ id: 'Farmers_Walk', category: 'strongman' }), true);
  assert.equal(isTimed({ id: 'Dead_Hang', category: 'strength' }), true);
  assert.equal(isTimed({ id: 'Hollow_Body_Hold', category: 'strength' }), true);
});

test('strength and custom exercises are not timed', () => {
  assert.equal(isTimed({ id: 'Barbell_Squat', category: 'strength' }), false);
  assert.equal(isTimed({ id: 'custom:abc', category: 'strength' }), false);
});

test('custom exercises follow their own measure', () => {
  assert.equal(isTimed({ id: 'custom:abc', category: 'strength', measure: 'time' }), true);
  assert.equal(isTimed({ id: 'custom:abc', category: 'strength', measure: 'reps' }), false);
});

test('a set shows the measure it was stored with', () => {
  assert.equal(setIsTimed({ reps: 8, seconds: null }, true), false);
  assert.equal(setIsTimed({ reps: null, seconds: 45 }, false), true);
  assert.equal(setIsTimed({ reps: null, seconds: null }, true), true);
  assert.equal(setIsTimed({ reps: null, seconds: null }, false), false);
  assert.equal(setIsTimed({ reps: 8, seconds: 45 }, true), true);
});

test('seconds labels', () => {
  assert.equal(formatSeconds(45), '45s');
  assert.equal(formatSeconds(90), '1:30');
  assert.equal(formatSeconds(120), '2:00');
});
