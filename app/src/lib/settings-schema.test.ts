import assert from 'node:assert/strict';
import { test } from 'node:test';

import { parseStoredSettings, restoreSettings, settingsSchema } from './settings-schema.ts';

const quiet = () => {};

test('a missing row gives defaults', () => {
  assert.deepEqual(parseStoredSettings(null, quiet), settingsSchema.parse({}));
});

test('a corrupt row keeps valid fields, defaults the rest, and warns', () => {
  const warnings: unknown[][] = [];
  const s = parseStoredSettings(JSON.stringify({ unit: 'lb', restSeconds: 9999, accent: 'nope', name: 'Sam' }), (...a) => warnings.push(a));
  assert.equal(s.unit, 'lb');
  assert.equal(s.name, 'Sam');
  assert.equal(s.restSeconds, 90);
  assert.equal(s.accent, 'ember');
  assert.equal(warnings.length, 1);
});

test('unparseable JSON and non-objects fall back to defaults', () => {
  assert.deepEqual(parseStoredSettings('{nope', quiet), settingsSchema.parse({}));
  assert.deepEqual(parseStoredSettings('[1,2]', quiet), settingsSchema.parse({}));
});

test('restoring a backup keeps device-specific state', () => {
  const current = settingsSchema.parse({ onboarded: true, health: true, demo: false, reminders: { days: [2], hour: 7, minute: 0 }, unit: 'kg' });
  const imported = settingsSchema.parse({ onboarded: false, health: false, demo: true, reminders: null, unit: 'lb', name: 'Backup' });
  const next = restoreSettings(current, imported);
  assert.equal(next.unit, 'lb');
  assert.equal(next.name, 'Backup');
  assert.equal(next.onboarded, true);
  assert.equal(next.health, true);
  assert.equal(next.demo, false);
  assert.deepEqual(next.reminders, current.reminders);
});
