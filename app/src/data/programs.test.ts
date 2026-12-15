import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { isTimed } from '../lib/measure.ts';
import { PROGRAMS } from './programs.ts';

const catalog = new Map(
  (JSON.parse(readFileSync(new URL('./exercises.json', import.meta.url), 'utf8')) as { id: string; category: string }[]).map((e) => [e.id, e]),
);

test('program ids are unique and every program has days', () => {
  assert.equal(new Set(PROGRAMS.map((p) => p.id)).size, PROGRAMS.length);
  for (const p of PROGRAMS) {
    assert.ok(p.days.length > 0, p.id);
    assert.ok(Number.isInteger(p.daysPerWeek) && p.daysPerWeek >= 1 && p.daysPerWeek <= 7, p.id);
    assert.match(p.source, /^https:\/\//, p.id);
    assert.ok(p.progression.length > 0, p.id);
  }
});

test('every exercise exists, every day has exercises, sets and counts are sane', () => {
  for (const p of PROGRAMS)
    for (const day of p.days) {
      assert.ok(day.exercises.length > 0, `${p.id} / ${day.name}`);
      for (const [id, sets, n, options] of day.exercises) {
        const exercise = catalog.get(id);
        assert.ok(exercise, `${p.id} / ${day.name}: unknown exercise ${id}`);
        assert.ok(sets >= 1 && sets <= 10, `${id} sets`);
        if (isTimed(exercise)) {
          assert.ok(n >= 10 && n <= 300, `${id}: ${n}s is not a plausible hold`);
          assert.ok(!options?.amrap, `${id}: a timed set can't be AMRAP`);
        } else assert.ok(n >= 1 && n <= 30, `${id}: ${n} reps`);
        if (options?.rest !== undefined) assert.ok(options.rest >= 30 && options.rest <= 600, `${id} rest`);
      }
    }
});

test('supersets pair up: each id appears at least twice, back to back, in one day', () => {
  for (const p of PROGRAMS)
    for (const day of p.days) {
      const ids = day.exercises.map((e) => e[3]?.superset);
      for (const id of new Set(ids.filter((x) => x !== undefined))) {
        const at = ids.flatMap((x, i) => (x === id ? [i] : []));
        assert.ok(at.length >= 2, `${p.id} / ${day.name}: superset ${id} is alone`);
        assert.equal(at[at.length - 1] - at[0], at.length - 1, `${p.id} / ${day.name}: superset ${id} is not contiguous`);
      }
    }
});
