import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { CORE_UNILLUSTRATED } from './core-exercises.ts';
import { CANONICAL } from './exercise-names.ts';

const exercises: { id: string; name: string; art: unknown }[] = JSON.parse(readFileSync(new URL('./exercises.json', import.meta.url), 'utf8'));
const extras: { id: string; name: string }[] = JSON.parse(readFileSync(new URL('../../scripts/art/extra-exercises.json', import.meta.url), 'utf8'));

test('core unillustrated ids exist and really have no demo', () => {
  for (const id of CORE_UNILLUSTRATED) {
    const e = exercises.find((x) => x.id === id);
    assert.ok(e, `${id} is not in the dataset`);
    assert.equal(e.art, null, `${id} has art now; drop it from CORE_UNILLUSTRATED`);
  }
  assert.equal(new Set(CORE_UNILLUSTRATED).size, CORE_UNILLUSTRATED.length);
});

test('every extra exercise is named in CANONICAL with its dataset name', () => {
  const canonical = new Map(CANONICAL.map(([id, name]) => [id, name]));
  for (const x of extras) assert.equal(canonical.get(x.id), x.name, `${x.id}: CANONICAL name differs from extra-exercises.json`);
});
